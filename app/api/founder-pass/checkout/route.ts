import { currentMember, apiError } from '@/lib/membership';
import {
  founderPassCheckoutUrl,
  FOUNDER_PASS_NAME,
} from '@/lib/founder-pass';

// Starts a Founder Pass purchase: signed-in members are redirected to the
// Stripe Payment Link (created in the Stripe Dashboard — no code). Guests are
// sent to sign in first so the pass binds to a real account. Until Cody
// configures the Payment Link URL, sales stay closed with a clear 503.
export async function GET(request: Request) {
  let member;
  try {
    member = await currentMember();
  } catch (e) {
    return apiError(e);
  }
  if (!member)
    return Response.redirect(
      new URL(
        '/signin?return_to=' + encodeURIComponent('/founder'),
        request.url,
      ),
    );
  if (member.founderPass === 1)
    return Response.redirect(new URL('/founder?already=1', request.url));

  const url = founderPassCheckoutUrl(member.id, member.email);
  if (!url)
    return Response.json(
      { error: `${FOUNDER_PASS_NAME} sales are not open yet.` },
      { status: 503 },
    );
  return Response.redirect(url);
}
