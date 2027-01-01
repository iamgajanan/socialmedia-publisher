# Login emails

Supabase → Authentication → Email Templates. These links work in every browser and mail app. Supabase's standard links also work, but only in the browser that asked for the email.

| Template | Link |
|---|---|
| Confirm sign up | `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/dashboard` |
| Reset password | `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/auth/update-password` |
| Change email address | `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email_change&next=/settings` |

Replace `{{ .ConfirmationURL }}` in the template with the link. The Site URL must be the app's address without a slash at the end.
