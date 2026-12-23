import { useState, type FormEvent } from "react";
import { Layout } from "@/components/layout";
import { PageTitle } from "@/components/page-title";

const EMAIL = "muneeb.fullstack.dev46@gmail.com";
const topics = ["An order", "A product", "Trade and wholesale", "Something else"];

export default function Contact() {
  const [opened, setOpened] = useState(false);

  // The shop has no mail server, so the form hands a finished message to the visitor's own mail app.
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const subject = `ShopFlow: ${data.get("topic")}`;
    const body = `${data.get("message")}\n\n${data.get("name")}`;
    window.location.href = `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    setOpened(true);
  };

  return (
    <Layout title="Contact">
      <PageTitle title="Say hello">
        <p>A real person reads every message and usually replies the same day.</p>
      </PageTitle>
      <div className="wrap grid gap-16 pb-28 lg:grid-cols-[1.5fr_1fr]">
        <form onSubmit={submit} className="space-y-8">
          <fieldset>
            <legend className="mb-3 font-semibold">What is it about?</legend>
            <div className="flex flex-wrap gap-2">
              {topics.map((t, i) => (
                <label key={t} className="cursor-pointer">
                  <input type="radio" name="topic" value={t} defaultChecked={i === 0} className="peer sr-only" />
                  <span className="flex min-h-12 items-center bg-surface px-5 font-semibold transition-colors peer-checked:bg-ink peer-checked:text-ground peer-focus-visible:outline-3 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-ink">{t}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <label className="block">
            <span className="mb-2 block font-semibold">Your name</span>
            <input className="field" name="name" autoComplete="name" required />
          </label>
          <label className="block">
            <span className="mb-2 block font-semibold">Your message</span>
            <textarea className="field" name="message" rows={6} required />
          </label>
          <div>
            <button className="ribbon text-lg">Write the email</button>
            <p role="status" className="mt-4 text-soft">
              {opened
                ? <>Your mail app should be open with the message ready to send. If not, write to <a className="link" href={`mailto:${EMAIL}`}>{EMAIL}</a>.</>
                : "This opens your mail app with everything filled in."}
            </p>
          </div>
        </form>
        <dl className="space-y-8 text-xl">
          <div><dt className="text-base text-soft">Email</dt><dd><a className="link break-all" href={`mailto:${EMAIL}`}>{EMAIL}</a></dd></div>
          <div><dt className="text-base text-soft">Phone, Monday to Friday, 9 to 6</dt><dd><a className="link" href="tel:+923113313836">+92 311 3313836</a></dd></div>
          <div><dt className="text-base text-soft">Find us</dt><dd>Islamabad, Pakistan</dd></div>
        </dl>
      </div>
    </Layout>
  );
}
