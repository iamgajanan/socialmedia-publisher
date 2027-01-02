# Login emails

The app sends the signup and password reset emails itself through Resend (`lib/auth/send-login-email.ts`), so `RESEND_API_KEY` and `RESEND_FROM_EMAIL` have to be set. The texts are in `lib/auth/login-email.ts`. Nothing has to be set in Supabase for these two.

Without the Resend settings, Supabase sends its standard emails. Their links work too, but only in the browser that asked for the email, and Supabase only delivers them to members of the project team.

Changing the email address in Settings still uses Supabase's sender. To reach every address there, set up custom SMTP in Supabase → Authentication → Emails.
