-- Enum values only: they must be committed before anything uses them.
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'ANNOUNCEMENT';
ALTER TYPE "ActivityAction" ADD VALUE IF NOT EXISTS 'NOTIFICATION_SETTINGS_CHANGED';
ALTER TYPE "ActivityAction" ADD VALUE IF NOT EXISTS 'EMAIL_BROADCAST_SENT';
