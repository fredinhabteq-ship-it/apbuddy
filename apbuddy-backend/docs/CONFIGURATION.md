# Configuration Options

This document lists the environment variables and database settings that control matching behaviour.

All environment variables are validated at startup. The service will fail to boot if any required key is missing.

Runtime thresholds are stored in the `CompanyConfig` table and can be managed via
`PUT /company/:companyId/config/:key` and `DELETE /company/:companyId/config/:key`.
If a key is not defined for a company, the service checks the parent organization's
configuration (via `organizationId`) before falling back to environment defaults.

## CompanyConfig keys

| Key | Description | Default |
| --- | ----------- | ------- |
| `PRICE_TOLERANCE_PCT` | Default unit price tolerance percentage when no tier applies | `2` |
| `PRICE_TOLERANCE_ABS` | Absolute unit price tolerance before percentage | `0.10` |
| `QTY_TOLERANCE_PCT` | Allowed quantity variance | `5` |
| `PRICE_TOLERANCE_TIERS` | Tiered unit price bands, e.g. `0-1000:5,1000-10000:3,10000-:1` | none |
| `LINE_TOTAL_TOLERANCE` | Allowed percentage difference per line total | `2` |
| `INVOICE_TOTAL_TOLERANCE` | Allowed percentage difference for invoice total | `2` |
| `OVER_RECEIVED_PCT` | Maximum over-received quantity | `0` |
| `UNDER_RECEIVED_PCT` | Minimum received quantity | `0` |
| `DATE_TOLERANCE_DAYS` | Allowed days difference between invoice and PO date | `0` |
| `DEFAULT_VENDOR_TOLERANCE_TYPE` | Default tolerance type for new vendors (`PERCENTAGE` or `ABSOLUTE`) | `PERCENTAGE` |
| `DEFAULT_VENDOR_TOLERANCE_VALUE` | Default tolerance value for new vendors | `0` |
| `DEFAULT_VENDOR_PRICE_TIERS` | Default price tolerance tiers for new vendors | none |
| `DEFAULT_VENDOR_PAYMENT_TERMS` | Default payment terms string for new vendors | none |

## Vendor fields

Vendors may override price tolerance tiers using the `priceToleranceTiers` column. The format is the same as `PRICE_TOLERANCE_TIERS` above. Invoice total tolerances are controlled by `toleranceType` (`PERCENTAGE` or `ABSOLUTE`) and `toleranceValue`.

## Vendor defaults

| Key | Description | Default |
| --- | ----------- | ------- |
| `DEFAULT_VENDOR_TOLERANCE_TYPE` | Tolerance type applied when new vendors are created | `PERCENTAGE` |
| `DEFAULT_VENDOR_TOLERANCE_VALUE` | Value used with `DEFAULT_VENDOR_TOLERANCE_TYPE` | `2` |
| `DEFAULT_VENDOR_PRICE_TIERS` | Price tolerance tiers assigned to new vendors | none |
| `DEFAULT_VENDOR_PAYMENT_TERMS` | Payment terms automatically assigned to new vendors | `Net 30` |

## Vendor Policy

Vendor tolerance settings cascade through three levels:

1. **Environment defaults** – baseline values used when no company configuration exists.
2. **Company configuration** – entries in `CompanyConfig` override the defaults and apply to all vendors under that company.
3. **Vendor overrides** – the `priceToleranceTiers`, `toleranceType`, and `toleranceValue` fields on the `Vendor` record take precedence over both company and environment settings.

Child companies inherit policy from their parent organization if a value is not defined at their level. The matching engine always checks the vendor record first and walks up the hierarchy until a setting is found.

## Vendor Portal

`VENDOR_PORTAL_BASE_URL` – Base URL used when emailing onboarding links. Defaults to `https://vendor-portal.apbuddy.com` if unset.
`INVITE_TOKEN_TTL_HOURS` – Hours vendor invite links remain valid. Defaults to `48`.

## Authentication

`JWT_SECRET` – Secret string used to sign JSON Web Tokens. Must be set in all environments.
`HASHING_SALT_ROUNDS` – Number of bcrypt salt rounds when hashing passwords. Defaults to `12`.

## Email

`MAILGUN_API_KEY` – API key used by `EmailsService` to send messages.
`MAILGUN_DOMAIN` – Mailgun domain for outgoing email.
`MAILGUN_FROM` – Optional from-address. Defaults to `AP Buddy <no-reply@{MAILGUN_DOMAIN}>`.
`APP_BASE_URL` – Base URL for links in emails such as password resets.
