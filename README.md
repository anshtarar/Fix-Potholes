# Pothole Report App

A small browser app for reporting potholes with:

- reporter email capture
- camera photo capture
- low, medium, and high danger levels
- high-accuracy browser geolocation
- a generated report image with the location printed under the photo
- an email draft for the responsible authority

## Run

Serve the folder from localhost so camera permissions work:

```powershell
python -m http.server 5173
```

Then open:

```text
http://localhost:5173
```

## Email Delivery

Static browser apps cannot silently send email with file attachments. This app downloads the generated report image and opens a mail draft addressed to the authority email entered in the form.

For fully automatic delivery to NHAI or another authority, connect the frontend to a backend endpoint that sends email through a verified provider such as SMTP, SendGrid, Mailgun, Amazon SES, or Resend.
