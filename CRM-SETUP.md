# Royal Motors CRM deployment

The Hostinger workflow builds the storefront and deploys it over explicit FTPS
on port 21. CRM
customer data is stored in `public/storage/`, which is blocked from direct web
access by its `.htaccess` file. Do not commit files from that directory.

## Configure the administrator

In the GitHub repository, add these Actions secrets:

- `ROYAL_CRM_ADMIN_EMAIL` — the email address to use for CRM sign-in.
- `ROYAL_CRM_ADMIN_PASSWORD` — the matching password (1 to 1024 characters).

The deployment generates a salted PBKDF2 password verifier and places it in
the protected storage directory. The password itself is not added to the
repository or deployment artifact. Royal Motors has its own CRM account and
customer data, separate from Omnicore. Create a dedicated Royal Motors email
and password; do not reuse Omnicore credentials or paste the password into chat
or source code.

If either secret is missing, the public storefront still deploys, but CRM
sign-in stays disabled. After adding or changing the secrets, run the
**Royal Motors Hostinger** workflow again to deploy the configuration.

## Customer enquiries

New fitment enquiries are recorded in the private CRM data file before the
success response is returned. The existing email notification addresses are
retained. A storage failure returns an error instead of showing a false
success confirmation.

## Catalogue prices

The initial USD and ZWG starting prices are clearly marked as sample
placeholders. In the CRM, open **Catalogue** and choose **Edit details & price**
to replace them. Uncheck the sample-price option only after the prices are
confirmed. Current prices are displayed on the homepage and shop; size and
fitment can affect the final price.
