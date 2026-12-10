# Architecture rules

- Manual payment creation uses `create-payment` with server-side legacy admin verification and paginated reads, so browser insert restrictions and the API row cap cannot silently break registration.
- Keep the new-payment dialog in a dedicated admin component; the payment page owns athlete/season selection and existing editing.