import Order from "../models/orderModel.js";
import Product from "../models/productmodel.js";
import User from "../models/userModel.js";
import { roundCurrency } from "../helper/utils.js";

// Get dashboard analytics for admin (separating confirmed revenue from pending/COD order values)
export const getDashboardStats = async (req, res, next) => {
  const [
    totalUsers,
    totalProducts,
    totalOrders,
    activeOrders,
    revenueByPaymentAgg,
    ordersByStatus,
    lowStockProducts,
    topProducts,
  ] = await Promise.all([
    User.countDocuments(),
    Product.countDocuments(),
    Order.countDocuments(),
    Order.countDocuments({
      orderStatus: { $ne: "Cancelled" },
      isDeleted: { $ne: true },
    }),
    Order.aggregate([
      { $match: { orderStatus: { $ne: "Cancelled" } } },
      {
        $group: {
          _id: "$paymentInfo.status",
          amount: { $sum: "$totalPrice" },
        },
      },
    ]),
    Order.aggregate([
      { $group: { _id: "$orderStatus", count: { $sum: 1 } } },
    ]),
    Product.find({ stock: { $lte: 5 } })
      .select("name stock price category")
      .sort("stock")
      .limit(10),
    Order.aggregate([
      { $match: { orderStatus: { $ne: "Cancelled" } } },
      { $unwind: "$orderItems" },
      {
        $group: {
          _id: "$orderItems.product",
          name: { $first: "$orderItems.name" },
          totalSold: { $sum: "$orderItems.quantity" },
          revenue: {
            $sum: { $multiply: ["$orderItems.price", "$orderItems.quantity"] },
          },
        },
      },
      { $sort: { totalSold: -1 } },
      { $limit: 5 },
    ]),
  ]);

  const paymentTotals = new Map(
    revenueByPaymentAgg.map((entry) => [entry._id, entry.amount]),
  );
  const confirmedRevenue = roundCurrency(paymentTotals.get("Paid") || 0);
  const pendingCodValue = roundCurrency(paymentTotals.get("COD") || 0);
  const pendingPaymentValue = roundCurrency(paymentTotals.get("Pending") || 0);
  const totalRevenue = roundCurrency(
    confirmedRevenue + pendingCodValue + pendingPaymentValue,
  );

  res.status(200).json({
    success: true,
    stats: {
      totalUsers,
      totalProducts,
      totalOrders,
      activeOrders,
      totalRevenue,
      confirmedRevenue,
      pendingCodValue,
      pendingPaymentValue,
      ordersByStatus,
      lowStockProducts,
      topProducts,
    },
  });
};
