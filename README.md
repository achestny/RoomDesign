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

## Users
No sign-up and no user management in the app. The Users table holds one built-in user who owns the rooms and favorites; the entity and its relationships stay in the data model and the ERD.

## How designs are generated
Two modes, both called directly from the browser:
- **Gemini – Nano Banana 2 Lite (`gemini-3.1-flash-lite-image`)**, when a Gemini API key is saved (key button in the header). The uploaded photo is sent together with the prompt, and the model edits that photo: same room size, walls, windows and camera angle, new furniture and finishes. The key is stored only in the browser, never in the code. Image models are billed per image, so the key's Google project needs billing. Recommended: restrict the key to `achestny.github.io`.
- **Free tier – Pollinations.ai (FLUX)**, when there is no key. Text only: the model never sees the photo, so the prompt pins a realistic room scale. About one image per 45 seconds; the app follows the server's `Retry-After` and retries for up to 12 minutes.

`final_prompt` stores the exact prompt for the mode that was used.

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
