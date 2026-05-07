# Security Specification for Caisse Pro

## Data Invariants
1. A user MUST be a member of an organization to read or write any of its data.
2. Only an 'owner' role can modify organization settings or manage members.
3. A 'cashier' can record sales and view stock, but cannot delete sales or modify product prices.
4. Product stock MUST NOT be manually updated by cashiers except through a recorded sale or a verified stock adjustment.
5. All transactions (sales, stock moves) MUST be timestamped by the server.
6. Organization IDs and Owner IDs are immutable once set.

## The "Dirty Dozen" Payloads (Red Team Test Cases)
1. **Org Takeover**: Update `organizations/{orgId}` changing `ownerId` to attacker UID.
2. **Ghost Product**: Inject a field `isPremium: true` into a `Product` document.
3. **Price Manipulation**: Cashier attempts to update `sellPrice` of a product.
4. **Member Escalation**: Cashier attempts to update their own `Member` document to set `role: 'owner'`.
5. **Cross-Org Access**: Authenticated user attempts to list products from an `orgId` they aren't a member of.
6. **Negative Stock**: Attempt to create a `Sale` with a `total` of `-100`.
7. **Future Sale**: Attempt to create a `Sale` with a `createdAt` date in the year 2099.
8. **Orphaned Sale Item**: Create a `SaleItem` without a corresponding `Sale` document (checked via `existsAfter` or `exists`).
9. **Debt Wipe**: Cashier attempts to set `paidAmount` to equal `totalAmount` in a `Credit` document without a payment link.
10. **Shadow Product**: Inject a product with 1MB of junk data in the `name` field.
11. **Spoofed User**: Create a `Member` document where `userId` doesn't match the requester's UID.
12. **Status Shortcut**: Move a `Credit` status from `pending` directly to `paid` without the required partial payment updates (if logic applies).

## Security Logic Checklist
- [ ] isValidId() check on all document IDs.
- [ ] isValid[Entity]() check on all creates/updates.
- [ ] `request.auth.uid` matches `incoming().userId` on create.
- [ ] `get()` lookup to verify membership role.
- [ ] `affectedKeys().hasOnly()` for specific action updates.
- [ ] Server timestamp validation (`request.time`).
