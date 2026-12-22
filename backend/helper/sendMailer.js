import mail from "nodemailer";

let cachedTransporter = null;

// Lazily create and reuse a pooled SMTP transporter across email sends
const getTransporter = () => {
  if (!cachedTransporter) {
    cachedTransporter = mail.createTransport({
      pool: true,
      maxConnections: 5,
      service: process.env.SMTP_SERVICE,
      auth: {
        user: process.env.SMTP_MAIL,
        pass: process.env.SMTP_PASSWORD,
      },
    });
  }
  return cachedTransporter;
};

// Send an email using the shared pooled SMTP transporter
export const sendEmail = async (options) => {
  const transporter = getTransporter();
  await transporter.sendMail({
    from: process.env.SMTP_MAIL,
    to: options.email,
    subject: options.subject,
    text: options.message,
    html: options.html,
  });
};
