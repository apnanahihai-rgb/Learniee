import "server-only";

import { DemoBookingStatus } from "@prisma/client";

import { screenChatMessage } from "@/features/chat/utils/chatScreening";
import { notifyDemoCancelled } from "@/features/shared/server/notificationTriggers.service";
import { DEMO_POLICY } from "@/lib/platformConfig";
import { prisma } from "@/lib/prisma";

export class DemoCancelError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

/**
 * Teacher cancels their own confirmed demo, with a reason, at least
 * `DEMO_POLICY.cancelNoticeHours` before it starts. In the same transaction
 * the Parent gets one demo coupon back: a used free coupon is released, and a
 * paid demo earns one extra coupon.
 */
export async function cancelDemoByTeacher(
  teacherId: string,
  bookingId: string,
  reason: string,
  now: Date = new Date(),
) {
  // The Parent reads this text, so it gets the same phone-number block as chat.
  if (screenChatMessage(reason).level === "BLOCKED") {
    throw new DemoCancelError("Please remove phone numbers from the reason.");
  }

  const booking = await prisma.demoBooking.findFirst({
    where: { id: bookingId, teacherId },
    select: { status: true, scheduledAt: true, isPaid: true, demoCouponId: true },
  });

  if (!booking) throw new DemoCancelError("Demo not found.", 404);

  if (booking.status !== DemoBookingStatus.CONFIRMED || !booking.scheduledAt) {
    throw new DemoCancelError("Only a confirmed demo can be cancelled.", 409);
  }

  const earliestStart = new Date(now.getTime() + DEMO_POLICY.cancelNoticeHours * 3_600_000);
  const tooLate = `A demo can only be cancelled at least ${DEMO_POLICY.cancelNoticeHours} hours before it starts.`;

  if (booking.scheduledAt < earliestStart) throw new DemoCancelError(tooLate, 409);

  await prisma.$transaction(async (tx) => {
    // Conditional update: a double click can't return two coupons.
    const { count } = await tx.demoBooking.updateMany({
      where: {
        id: bookingId,
        teacherId,
        status: DemoBookingStatus.CONFIRMED,
        scheduledAt: { gte: earliestStart },
      },
      data: { status: DemoBookingStatus.CANCELLED, cancelledAt: now, cancelReason: reason },
    });

    if (count !== 1) {
      throw new DemoCancelError("This demo has already changed. Refresh and try again.", 409);
    }

    const released = booking.isPaid
      ? 0
      : (
          await tx.demoCoupon.updateMany({
            where: { id: booking.demoCouponId, usedCount: { gt: 0 } },
            data: { usedCount: { decrement: 1 } },
          })
        ).count;

    if (released === 0) {
      await tx.demoCoupon.update({
        where: { id: booking.demoCouponId },
        data: { totalIssued: { increment: 1 } },
      });
    }
  });

  await notifyDemoCancelled(bookingId);
}
