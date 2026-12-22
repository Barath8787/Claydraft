import { useState } from "react";
import { Clock, Mail, MapPin, Phone } from "lucide-react";
import toast from "react-hot-toast";
import Layout from "../Components/Layout";

// Studio contact page matching the calm minimalist editorial theme
export default function Contact() {
  const [form, setForm] = useState({ name: "", email: "", message: "" });

  // Acknowledge inquiry locally until a contact endpoint is connected
  const handleSubmit = (e) => {
    e.preventDefault();
    toast.success("Message received — our studio will reply shortly");
    setForm({ name: "", email: "", message: "" });
  };

  return (
    <Layout>
      <section className="bg-linen border-b border-line py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <p className="eyebrow">Get In Touch</p>
          <h1 className="font-serif text-4xl sm:text-5xl text-ink mt-2">
            Contact Studio
          </h1>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-5 space-y-6">
          <p className="text-sm leading-7 text-muted">
            Questions about an order, custom stoneware sets, or wholesale pieces?
            Write to us and our team will gladly help.
          </p>

          <div className="bg-surface border border-line divide-y divide-line text-xs">
            <div className="p-5 flex items-start gap-3.5">
              <Mail size={16} strokeWidth={1.5} className="text-olive mt-0.5" />
              <div>
                <p className="section-title text-[10px]">Email</p>
                <p className="text-muted mt-1">studio@claydraft.store</p>
              </div>
            </div>
            <div className="p-5 flex items-start gap-3.5">
              <Phone size={16} strokeWidth={1.5} className="text-olive mt-0.5" />
              <div>
                <p className="section-title text-[10px]">Phone</p>
                <p className="text-muted mt-1">+91 98765 43210</p>
              </div>
            </div>
            <div className="p-5 flex items-start gap-3.5">
              <MapPin size={16} strokeWidth={1.5} className="text-olive mt-0.5" />
              <div>
                <p className="section-title text-[10px]">Studio</p>
                <p className="text-muted mt-1">Chennai, Tamil Nadu, India</p>
              </div>
            </div>
            <div className="p-5 flex items-start gap-3.5">
              <Clock size={16} strokeWidth={1.5} className="text-olive mt-0.5" />
              <div>
                <p className="section-title text-[10px]">Hours</p>
                <p className="text-muted mt-1">Mon – Sat, 10:00 AM – 6:00 PM</p>
              </div>
            </div>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-surface border border-line p-8 space-y-4"
        >
          <h2 className="section-title mb-2">Send a Message</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              required
              placeholder="Your name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="field-input"
            />
            <input
              required
              type="email"
              placeholder="Your email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="field-input"
            />
          </div>
          <textarea
            required
            rows={5}
            placeholder="How can we help?"
            value={form.message}
            onChange={(e) => setForm({ ...form, message: e.target.value })}
            className="field-input resize-none"
          />
          <button type="submit" className="btn-olive">
            Send Inquiry
          </button>
        </form>
      </div>
    </Layout>
  );
}
