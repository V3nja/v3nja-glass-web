import { ArrowRight, MessageSquareText, ShieldCheck } from 'lucide-react';

/** Honest placeholder for SMS until a compliant carrier/provider is configured. */
export function PhoneNumbersCard() {
  return (
    <section className="card phone-card glass" aria-labelledby="phone-card-title">
      <div className="card-head">
        <span className="card-kicker">
          <MessageSquareText size={15} /> US SMS NUMBERS
        </span>
        <span className="phone-status">COMING SOON</span>
      </div>
      <div className="phone-card-mark" aria-hidden="true">
        <MessageSquareText size={22} />
      </div>
      <h2 id="phone-card-title">Phone inboxes are not live yet.</h2>
      <p>
        BILIONMAIL email is ready to use. US numbers need a carrier-backed service and compliant provisioning; we
        won’t show shared or unverified numbers as if they can receive your messages.
      </p>
      <div className="phone-card-note">
        <ShieldCheck size={15} /> No SMS is stored or routed here yet.
      </div>
      <a className="phone-card-link" href="#inbox">
        Use the live email inbox <ArrowRight size={15} />
      </a>
    </section>
  );
}
