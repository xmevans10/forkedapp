# Email Templates Configuration

This document describes how to configure custom Forked-branded email templates in Supabase Dashboard.

## Overview

Forked uses Supabase Auth for email-based authentication. All email templates are configured in the Supabase Dashboard, not in code. This includes:

- Password reset emails
- Email verification
- Magic link emails (OTP)
- Email change confirmations

## Accessing Email Templates

1. Go to your Supabase Dashboard
2. Navigate to **Authentication** > **Email Templates**
3. You'll see templates for:
   - Confirm signup
   - Magic Link
   - Change Email Address
   - Reset Password

## Branding Guidelines

### Colors
- Primary Accent: Use Forked's brand color (check `constants/config.ts` or design system)
- Background: Light, clean background (#F9F8F6 or similar)
- Text: Dark, readable text color

### Tone
- Friendly and approachable
- Clear and concise
- Professional but not overly formal
- Use lowercase for casual tone (matching app UI)

### Logo
- Include Forked logo at the top of emails
- Use high-resolution logo (PNG or SVG)
- Ensure logo is properly sized for email clients

## Template Customization

### Password Reset Email

**Subject Line:**
```
Reset your Forked password
```

**Template Structure:**
```
[Forked Logo]

Hey there,

We received a request to reset your password. Click the link below to create a new password:

[Reset Password Button/Link]

This link will expire in 1 hour.

If you didn't request this, you can safely ignore this email.

Happy cooking,
The Forked Team
```

**Key Variables:**
- `{{ .ConfirmationURL }}` - The password reset link
- `{{ .Email }}` - User's email address
- `{{ .Token }}` - Reset token (if needed)

### Magic Link / OTP Email

**Subject Line:**
```
Your Forked sign-in code
```

**Template Structure:**
```
[Forked Logo]

Hey there,

Here's your sign-in code for Forked:

[Large, prominent 6-digit code]

This code will expire in 10 minutes.

If you didn't request this, you can safely ignore this email.

Happy cooking,
The Forked Team
```

**Key Variables:**
- `{{ .Token }}` - The OTP code (6 digits)
- `{{ .Email }}` - User's email address
- `{{ .ConfirmationURL }}` - Magic link URL (alternative to code)

### Email Verification

**Subject Line:**
```
Verify your Forked account
```

**Template Structure:**
```
[Forked Logo]

Welcome to Forked!

Please verify your email address by clicking the link below:

[Verify Email Button/Link]

This link will expire in 24 hours.

If you didn't create an account, you can safely ignore this email.

Happy cooking,
The Forked Team
```

**Key Variables:**
- `{{ .ConfirmationURL }}` - The verification link
- `{{ .Email }}` - User's email address
- `{{ .Token }}` - Verification token (if needed)

### Email Change Confirmation

**Subject Line:**
```
Confirm your new Forked email
```

**Template Structure:**
```
[Forked Logo]

Hey there,

You requested to change your email address. Click the link below to confirm:

[Confirm Email Change Button/Link]

This link will expire in 1 hour.

If you didn't request this change, please contact support immediately.

Happy cooking,
The Forked Team
```

**Key Variables:**
- `{{ .ConfirmationURL }}` - The confirmation link
- `{{ .Email }}` - New email address
- `{{ .Token }}` - Confirmation token (if needed)

## HTML Email Template Example

Here's a basic HTML structure you can use:

```html
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Forked</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #F9F8F6;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #F9F8F6; padding: 40px 20px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="background-color: #FFFFFF; border-radius: 12px; padding: 40px; max-width: 100%;">
          <!-- Logo -->
          <tr>
            <td align="center" style="padding-bottom: 32px;">
              <img src="[LOGO_URL]" alt="Forked" style="max-width: 120px; height: auto;">
            </td>
          </tr>
          
          <!-- Content -->
          <tr>
            <td style="color: #1A1A1A; font-size: 16px; line-height: 24px;">
              <p style="margin: 0 0 24px 0;">Hey there,</p>
              
              <p style="margin: 0 0 24px 0;">
                [EMAIL_CONTENT]
              </p>
              
              <!-- Button -->
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td align="center" style="padding: 24px 0;">
                    <a href="{{ .ConfirmationURL }}" style="display: inline-block; padding: 16px 32px; background-color: [PRIMARY_COLOR]; color: #FFFFFF; text-decoration: none; border-radius: 12px; font-weight: 600; font-size: 16px;">
                      [BUTTON_TEXT]
                    </a>
                  </td>
                </tr>
              </table>
              
              <p style="margin: 24px 0 0 0; color: #666666; font-size: 14px;">
                This link will expire in [EXPIRY_TIME].
              </p>
              
              <p style="margin: 24px 0 0 0; color: #666666; font-size: 14px;">
                If you didn't request this, you can safely ignore this email.
              </p>
            </td>
          </tr>
          
          <!-- Footer -->
          <tr>
            <td style="padding-top: 32px; border-top: 1px solid #E5E5E5; text-align: center; color: #666666; font-size: 14px;">
              <p style="margin: 0 0 8px 0;">Happy cooking,</p>
              <p style="margin: 0; font-weight: 600;">The Forked Team</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
```

## Testing Email Templates

1. **Use Supabase's Test Email Feature:**
   - In the Email Templates section, click "Send test email"
   - Enter a test email address
   - Review the email in your inbox

2. **Test in Production:**
   - Use a real email address
   - Trigger the email flow (e.g., request password reset)
   - Check email rendering across different clients:
     - Gmail (web and mobile)
     - Apple Mail
     - Outlook
     - Other common email clients

## Best Practices

1. **Mobile Responsive:**
   - Use responsive HTML tables
   - Keep content width under 600px
   - Use large, touch-friendly buttons (at least 44x44px)

2. **Accessibility:**
   - Use sufficient color contrast
   - Include alt text for images
   - Use semantic HTML

3. **Security:**
   - Links should expire (configure in Supabase Auth settings)
   - Include clear expiry times in email copy
   - Warn users if they didn't request the action

4. **Brand Consistency:**
   - Match app UI tone (lowercase, friendly)
   - Use consistent colors and fonts
   - Include Forked logo

## Configuration in Supabase

### Email Settings

1. Go to **Authentication** > **Email Templates**
2. For each template:
   - Click "Edit" on the template
   - Customize the HTML and text
   - Use Supabase template variables (e.g., `{{ .ConfirmationURL }}`)
   - Save changes

### Redirect URLs

Configure redirect URLs in **Authentication** > **URL Configuration**:
- Site URL: Your app's URL scheme (e.g., `forked://`)
- Redirect URLs: Add allowed redirect URLs
  - `forked://reset-password` (for password reset)
  - `forked://auth/callback` (for OAuth and magic links)

## Troubleshooting

### Emails Not Sending
- Check Supabase project email settings
- Verify SMTP configuration (if using custom SMTP)
- Check email rate limits

### Links Not Working
- Verify redirect URLs are configured correctly
- Check URL scheme matches app configuration
- Ensure deep linking is set up in app

### Styling Issues
- Test in multiple email clients
- Use inline CSS (many email clients strip `<style>` tags)
- Avoid complex CSS (use tables for layout)

## Resources

- [Supabase Email Templates Documentation](https://supabase.com/docs/guides/auth/auth-email-templates)
- [Supabase Auth Configuration](https://supabase.com/docs/guides/auth/auth-configuration)
- [Email HTML Best Practices](https://www.campaignmonitor.com/dev-resources/guides/coding/)

