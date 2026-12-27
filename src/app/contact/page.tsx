import { ContactUs } from "@/components/contact-us";

export const metadata = { title: "Contact us · SimbaCasa", description: "Send the SimbaCasa team a message." };

/** Where our messages send people with a question. Works signed out and while suspended. */
export default function ContactPage() {
  return <div className="mx-auto max-w-md px-5 pt-10 pb-10 text-center sm:pt-16">
    <h1 className="v6-h1 text-petrol">Contact us</h1>
    <p className="mt-3 text-body text-ink-muted">Send us a message and we’ll get back to you by email.</p>
    <ContactUs defaultOpen label="Write a message" className="btn btn-primary mt-4" />
  </div>;
}
