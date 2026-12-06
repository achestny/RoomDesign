# RoomDesign – room mood boards

Upload a photo of a room, pick a style, and build a mood board for its new look: colors, inspiration images and notes. The design is done by the user, not by AI.
A static app (HTML/CSS/JavaScript, no server) hosted on GitHub Pages.

**Site:** https://achestny.github.io/RoomDesign/
**Data model (ERD):** https://achestny.github.io/RoomDesign/erd.html

## Entities
| Table | Role | Fields |
|---|---|---|
| Users | The site's user (one built-in user, no user management) | `user_id` (PK), `full_name`, `email`, `created_at` |
| Rooms | The original photo the user uploaded, with the room type | `room_id` (PK), `user_id` (FK), `room_type`, `image`, `created_at` |
| Styles | Fixed table filled in advance | `style_id` (PK), `name`, `preview_image` |
| Designs | A mood board: one room in one style | `design_id` (PK), `room_id` (FK), `style_id` (FK), `status`, `notes`, `board`, `image`, `created_at` |
| Favorites | Boards the user saved, from their rooms and the public gallery | `user_id` (FK), `design_id` (FK) – composite PK, `created_at` |

- `board` holds the board's items (colors, inspiration images, note cards); `image` is a snapshot of the board used as the thumbnail.

## Relationships
- A user uploads many rooms; each room belongs to one user (1:N).
- One room can have many designs, e.g. the same living room in three styles (1:N).
- One style is used for many designs (1:N).
- Users and designs are many-to-many, implemented by the Favorites table (N:M).

## Two fields worth presenting
- **status** in Designs: `Draft` or `Finished`. Drafts are private; finished boards appear in the public gallery.
- **notes**: free-text design notes written by the user (what to change, budget, shopping list).

## Data storage
No server, so the tables live in the browser (IndexedDB).

## Files
- `index.html` – the app · `erd.html` – the ERD page
- `assets/schema.js` – data model, Styles table, room types
- `assets/db.js` – table storage (IndexedDB) and referential integrity
- `assets/board.js` – image resizing and the board snapshot
- `assets/app.js` – screens · `assets/erd.js` – diagram · `assets/shell.js` – header, icons, dialogs
- `assets/style.css` – styles

## Credits
Style photos from Unsplash (Unsplash license): [Scandinavian](https://unsplash.com/photos/a-living-room-filled-with-furniture-and-a-large-window-OtXADkUh3-I), [Boho](https://unsplash.com/photos/white-and-brown-living-room-set-85pCvDWDMmI), [Japanese](https://unsplash.com/photos/a-room-with-a-table-and-rugs-on-the-floor-c6NOIRunSbI), [Industrial](https://unsplash.com/photos/modern-open-plan-loft-apartment-with-dining-area-and-kitchen-tqCfLSHgaIo), [Minimalist](https://unsplash.com/photos/gray-2-seat-sofa-near-brown-wooden-coffee-table-77JACslA8G0), [Mediterranean](https://unsplash.com/photos/living-room-with-vaulted-wood-ceiling-H9-YP66hHao), [welcome screen](https://unsplash.com/photos/a-living-room-filled-with-furniture-and-a-mirror-c0JoR_-2x3E).
