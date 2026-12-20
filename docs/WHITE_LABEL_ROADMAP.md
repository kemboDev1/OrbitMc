# OrbitMc White-label Go-to-Market & Architecture Roadmap

## Commercial position

**Offer:** branded community and messaging deployments for IT academies, learning centres and training companies.

**Primary promise:** give a learning organization a branded home for cohorts, student conversations, mentor communication and community recognition without commissioning an entirely new platform.

Do not position the product as a generic Discord replacement or claim that every feature is independently audited for enterprise use.

## Offer structure

### Current offer: dedicated deployment

Each customer receives a separately configured frontend deployment and a separate Supabase project. The delivery checklist should cover:

- brand configuration (\`name\`, \`shortTagline\`, \`supportEmail\`, \`websiteUrl\`, \`defaultAccent\`, plan pricing and payment providers);
- customer-owned or explicitly agreed Vercel and Supabase accounts;
- ordered database migrations and verified RLS policies;
- SMTP, auth redirect URLs and account recovery;
- Storage policies, upload limits and retention expectations;
- payment-provider configuration and webhook verification, only where in scope;
- backups, operational ownership, support and handover;
- a tested rollback and update procedure.

Do not promise a ten-minute production launch. Time depends on customer credentials, email provider, payment provider, DNS and security review.

### Future offer: shared multi-tenant service

This is a planned architecture track, not a production capability to sell until implemented and independently tested.

Before enabling shared tenancy, design and test:

1. \`organizations\` with stable tenant IDs, status, plan and created timestamps.
2. \`organization_memberships\` linking Supabase \`auth.users\` to organizations with explicit roles.
3. Tenant ownership for every tenant-scoped row; do not rely on a client-provided organization ID alone.
4. RLS policies that verify membership and role in the database. Never authorize from user-editable \`user_metadata\`.
5. Tenant-scoped Storage paths and policies, for example \`{organization_id}/{resource_id}\`, with authorization checked in SQL policies.
6. Tenant-specific branding, domains, locale defaults, limits, billing state and feature flags.
7. Platform operator access separated from organization admin access and recorded in an audit trail.
8. A documented export, deletion, backup, restore and tenant offboarding workflow.
9. Automated tests proving that a user in tenant A cannot read, write, update, delete or infer tenant B data through tables, views, RPCs, Edge Functions, Realtime or Storage.
10. Load, rate-limit, abuse, incident response and disaster-recovery tests.

Keep the dedicated deployment path available as a higher-isolation option after the shared service exists.

## Website conversion requirements

The public landing page should:

- speak to academy owners and operations leaders, not consumer chat users;
- explain the outcome before listing features;
- show an illustrative or real product preview, clearly labelled;
- explain current dedicated deployment versus future shared tenancy without conflating availability;
- disclose that messages are not end-to-end encrypted;
- use a working demo/contact route;
- avoid unverified customer logos, testimonials, usage counts, certifications or security claims;
- offer custom pricing only after the delivery cost and support scope are known.

## Lead qualification

Collect only business information needed to scope a demo:

- organization name and public website;
- contact name and work email;
- approximate active member count;
- number of cohorts or groups;
- required integrations;
- preferred deployment model;
- target launch window.

Publish a privacy notice before storing lead submissions. Do not collect student personal data in the sales form.

## First pilot

Start with one IT academy. Agree on the scope in writing, set up a separate instance, define acceptance criteria, and run a limited pilot before quoting a broad rollout. Request permission before publishing a case study or logo.

## Pricing experiments

Treat prices as hypotheses. Quote setup, hosting, email, payment fees, maintenance, support hours, custom work and taxes separately. Track the time required to deploy and support the pilot before setting a repeatable price list.

## Licensing

The repository currently contains an MIT License. Preserve required notices and obtain appropriate legal advice before making exclusive-ownership, source-code exclusivity or relicensing promises. Commercial setup, customization, deployment and support can be scoped as services, but must not be described as exclusive ownership of code covered by the existing MIT license.

## Go-to-market sequence

1. Prepare a reliable branded demo instance.
2. Record a 60–90 second product tour using the real running product.
3. Contact a small, relevant list of academy decision-makers with personalized outreach.
4. Run discovery calls and demos.
5. Convert one organization into a paid, limited-scope pilot.
6. Measure onboarding effort, support load and member adoption.
7. Publish a case study only with the customer's approval.
8. Refine packaging and repeat.
