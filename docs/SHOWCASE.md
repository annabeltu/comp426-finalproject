# Showcase walkthrough

Use two accounts and a small catalog. No remote demo accounts or records were created during implementation. Perform mutation steps yourself in an authorized test project when ready.

1. Browse Discover while logged out. Search, filter by type, and sort. Explain the asynchronous REST calls.
2. Sign up, confirm email if needed, and log in. Edit your profile bio/avatar. Explain Auth versus profiles.
3. Create media, then try the same title/type again to demonstrate the existing-page link.
4. Publish a rating/review, edit it, and show the changed average. Explain 1 = worst and 10 = best, and one review per user/media.
5. Create public/private lists and save media from the detail page. Remove an item. Explain the list_items join table.
6. In a second browser session, log in as another user, follow the first, and show the Following feed.
7. Like a review and leave a comment. Show author-only delete actions and ownership restrictions.
8. View a profile while logged out and confirm private lists are hidden.
9. After deployment, demonstrate the same flow at the actual Vercel URL.

## Questions to prepare for

- **Many-to-many?** Lists ↔ media via list_items. Follows and review_likes are additional examples.
- **Many-to-one?** Many reviews belong to one media item and one author.
- **Async frontend?** request() fetches JSON; useResource() handles loading/errors, ignores stale responses, and reloads after mutations.
- **Authentication?** The server verifies the Supabase session with getUser(); author IDs come from that session.
- **Authorization?** Server ownership checks and explicit public/owner filters for private lists. The privileged PostgreSQL connection must enforce these checks itself.
- **Why no posts table?** Reviews already represent posts with author, media, rating/body, likes, and comments.
- **Duplicates?** The API checks normalized title/type and links to existing media; database constraints enforce media identity and one review per user/media. The UI rule is stricter than the year-aware database identity.
- **Passwords?** Supabase Auth manages them; application tables never store them.
- **Next improvements?** Paging the remaining review/list collections, provider imports, and image uploads.

Your team must still participate as audience and answer questions. The pasted rubric’s listed categories total 50 points despite saying 75; check the course site for omitted criteria.
