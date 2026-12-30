// Reads site.config.json once, checks it, and shares it with every page.
import raw from '../site.config.json';

const stop = (m: string): never => { throw new Error(`site.config.json: ${m}`); };
const env = (globalThis as any).process?.env ?? {};

export const name = String(raw.siteName || 'Not Another Wheel');
export const owner = String(raw.ownerName || name);
export const email = String(raw.contactEmail || '');
if (email && !/^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(email)) stop('contactEmail is not an email address');

const publisher = String(raw.ads?.googleClient || '');
export const slots = [raw.ads?.slotBelowGuide, raw.ads?.slotBelowQuestions].map(s => String(s || ''));
if (publisher && !/^ca-pub-\d{16}$/.test(publisher)) stop('ads.googleClient should look like ca-pub- followed by 16 digits');
if (!publisher && slots.some(Boolean)) stop('add ads.googleClient, or clear the ad slot numbers');
// The ID alone only publishes ads.txt, so AdSense can check who owns the site. Ads start once there is a slot number.
export const client = slots.some(Boolean) ? publisher : '';
for (const s of slots) if (s && !/^\d{6,20}$/.test(s)) stop('ad slots are numbers only');
if (client && !email) stop('add a contactEmail before turning on ads, because the privacy page needs one');

export const verification = String(raw.googleSiteVerification || '');
if (verification && !/^[\w-]{20,100}$/.test(verification)) stop('googleSiteVerification should be only the code inside content="..."');
// Preview and branch deploys must not end up in search results
export const indexable = !env.CONTEXT || env.CONTEXT === 'production';
export const updated = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
