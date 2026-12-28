# Changelog

## 2026-09-03
- Orders API scores each order with the fraud service before it charges the card.

## 2026-08-30
- Bump pg to 8.12.

## 2026-08-12
- Confirmation emails go through the mail provider's HTTP API instead of the SMTP relay.

## 2026-07-20
- Remove the nightly CSV export. The accountants read the payments dashboard.

## 2026-07-02
- Rename validate to validateOrder in the Orders API.

## 2026-05-20
- Add the order total to the confirmation email.
