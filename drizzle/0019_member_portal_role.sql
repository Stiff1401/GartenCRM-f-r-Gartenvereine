-- Mitgliederportal: Rolle member_portal ist im Schema, muss aber auch in der DB-Enum existieren (Einladungen).
ALTER TYPE "public"."role_key" ADD VALUE IF NOT EXISTS 'member_portal';
