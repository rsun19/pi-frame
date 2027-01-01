import { apiResponse, assertAccess } from "@/lib/server/api";
import { setAsleep } from "@/lib/server/screen";

const handler = (asleep: boolean) => (request: Request) =>
  apiResponse(async () => {
    assertAccess(request);
    await setAsleep(asleep);
    return Response.json({ asleep });
  });

/** Turns the screen off until someone taps the frame. */
export const POST = handler(true);

/** Sent by the frame when a tap wakes it. */
export const DELETE = handler(false);
