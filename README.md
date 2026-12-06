# RoomDesign – AI room redesign

Upload a photo of a room, pick a style, and AI creates a design of the room in that style.
A static app (HTML/CSS/JavaScript, no server) hosted on GitHub Pages.

**Site:** https://achestny.github.io/RoomDesign/
**Data model (ERD):** https://achestny.github.io/RoomDesign/erd.html

## Entities
| Table | Role | Fields |
|---|---|---|
| Users | People who use the site | `user_id` (PK), `full_name`, `email`, `created_at` |
| Rooms | The original photo the user uploaded, with the room type | `room_id` (PK), `user_id` (FK), `room_type`, `image`, `created_at` |
| Styles | Fixed table filled in advance | `style_id` (PK), `name`, `preview_image`, `ai_prompt` |
| Designs | The AI output: one room + one style + the generated image | `design_id` (PK), `room_id` (FK), `style_id` (FK), `status`, `final_prompt`, `image`, `created_at` |
| Favorites | Designs users saved, including others' designs from the gallery | `user_id` (FK), `design_id` (FK) – composite PK, `created_at` |

## Relationships
- A user uploads many rooms; each room belongs to one user (1:N).
- One room can produce many designs, e.g. the same living room in three styles (1:N).
- One style is used for many designs (1:N).
- Users and designs are many-to-many, implemented by the Favorites table (N:M).

## Two fields worth presenting
- **status** in Designs: `In progress`, `Ready` or `Failed`. While `In progress`, a loading animation is shown.
- **final_prompt**: the full prompt actually sent – the style's `ai_prompt` plus the room type. On the design page both parts are highlighted.

## Users without sign-up
There is no sign-up page. The Users table starts with three demo users, and the menu at the top right switches between them. To demo the public gallery: create a design as one user, switch to another user, and save it to favorites.

## How designs are generated
- Model: FLUX via [Pollinations.ai](https://pollinations.ai), called directly from the browser.
- Without a key the free tier is used: about one image per 45 seconds per IP, and it is sometimes at capacity. The app follows the server's `Retry-After`, keeps the design `In progress`, and retries for up to 12 minutes before marking it `Failed`.
- Optional personal key (key button in the header) removes the wait. It is stored only in the browser, never in the code.
- **Limitation:** the model receives the prompt only, not the uploaded photo. The design shows a room of the same type in the chosen style, not an edit of the photo itself.

## Data storage
No server, so the tables live in the browser (IndexedDB). The public gallery shows designs by all users **in the same browser**.

## Files
- `index.html` – the app · `erd.html` – the ERD page
- `assets/schema.js` – data model, Styles table, demo users, final_prompt builder
- `assets/db.js` – table storage (IndexedDB) and referential integrity
- `assets/ai.js` – generation queue and status updates
- `assets/app.js` – screens · `assets/erd.js` – diagram · `assets/shell.js` – header, icons, dialogs
- `assets/style.css` – styles

## Credits
Style photos from Unsplash (Unsplash license): [Scandinavian](https://unsplash.com/photos/a-living-room-filled-with-furniture-and-a-large-window-OtXADkUh3-I), [Boho](https://unsplash.com/photos/white-and-brown-living-room-set-85pCvDWDMmI), [Japanese](https://unsplash.com/photos/a-room-with-a-table-and-rugs-on-the-floor-c6NOIRunSbI), [Industrial](https://unsplash.com/photos/modern-open-plan-loft-apartment-with-dining-area-and-kitchen-tqCfLSHgaIo), [Minimalist](https://unsplash.com/photos/gray-2-seat-sofa-near-brown-wooden-coffee-table-77JACslA8G0), [Mediterranean](https://unsplash.com/photos/living-room-with-vaulted-wood-ceiling-H9-YP66hHao), [welcome screen](https://unsplash.com/photos/a-living-room-filled-with-furniture-and-a-mirror-c0JoR_-2x3E).
