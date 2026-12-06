# RoomDesign – הדמיית עיצוב חדרים בעזרת AI

מעלים תמונה של חדר, בוחרים סגנון, וה-AI יוצר הדמיה של החדר בסגנון שבחרתם.
אפליקציה סטטית (HTML/CSS/JavaScript, ללא שרת), בעברית ומיושרת לימין, מתארחת ב-GitHub Pages.

**האתר:** https://achestny.github.io/RoomDesign/
**מודל הנתונים (ERD):** https://achestny.github.io/RoomDesign/erd.html

## הישויות
| טבלה | תפקיד | שדות |
|---|---|---|
| Users | מי שנרשם לאתר | `user_id` (PK), `full_name`, `email`, `password_hash`, `created_at` |
| Rooms | התמונה המקורית שהמשתמש העלה, ולצידה סוג החדר | `room_id` (PK), `user_id` (FK), `room_type`, `image`, `created_at` |
| Styles | טבלה קבועה שממולאת מראש | `style_id` (PK), `name`, `preview_image`, `ai_prompt` |
| Designs | התוצר של ה-AI: חדר אחד + סגנון אחד + התמונה שנוצרה | `design_id` (PK), `room_id` (FK), `style_id` (FK), `status`, `final_prompt`, `image`, `created_at` |
| Favorites | הדמיות שמשתמשים שמרו, כולל של אחרים מהגלריה | `user_id` (FK), `design_id` (FK) – מפתח ראשי משולב, `created_at` |

## הקשרים
- משתמש מעלה הרבה חדרים, וכל חדר שייך למשתמש אחד (1:N).
- מחדר אחד אפשר לייצר הרבה הדמיות, למשל אותו סלון בשלושה סגנונות (1:N).
- סגנון אחד משמש להרבה הדמיות (1:N).
- בין משתמשים להדמיות יש קשר רבים-לרבים, והטבלה Favorites מממשת אותו (N:M).

## שני השדות שכדאי להציג
- **status** ב-Designs: "בתהליך", "מוכן" או "נכשל". בזמן "בתהליך" מוצגת אנימציית טעינה.
- **final_prompt**: הפרומפט המלא שנשלח בפועל: ה-`ai_prompt` של הסגנון יחד עם סוג החדר. בעמוד ההדמיה שני החלקים מודגשים בצבעים שונים.

## איך נוצרת ההדמיה
- המודל: FLUX דרך [Pollinations.ai](https://pollinations.ai), שנקרא ישירות מהדפדפן.
- בלי מפתח משתמשים בשירות החינמי, שמאפשר תמונה אחת בכל 45 שניות בערך. הדמיות נוספות ממתינות בתור, והסטטוס נשאר "בתהליך".
- אפשר להזין מפתח אישי (כפתור המפתח בכותרת). המפתח נשמר רק בדפדפן ולא בקוד.
- **מגבלה:** המודל מקבל את הפרומפט בלבד, בלי התמונה שהועלתה. ההדמיה מציגה חדר מאותו סוג בסגנון שנבחר, לא עריכה של התמונה עצמה.

## שמירת הנתונים
אין שרת, ולכן הטבלאות נשמרות בדפדפן (IndexedDB). הגלריה הציבורית מציגה את ההדמיות של כל המשתמשים שנרשמו **באותו דפדפן**. כדי להדגים אותה: נרשמים, מייצרים הדמיה, מתנתקים, נרשמים כמשתמש שני ושומרים את ההדמיה במועדפים.

## קבצים
- `index.html` – האפליקציה · `erd.html` – תרשים ה-ERD
- `assets/schema.js` – מודל הנתונים, טבלת הסגנונות ובניית final_prompt
- `assets/db.js` – שמירת הטבלאות (IndexedDB) ושלמות התייחסות
- `assets/ai.js` – תור היצירה מול המודל ועדכון status
- `assets/app.js` – המסכים · `assets/erd.js` – ציור התרשים · `assets/shell.js` – כותרת, אייקונים, חלונות
- `assets/style.css` – עיצוב

## קרדיטים
צילומי הסגנונות מ-Unsplash (רישיון Unsplash): [סקנדינבי](https://unsplash.com/photos/a-living-room-filled-with-furniture-and-a-large-window-OtXADkUh3-I), [בוהו](https://unsplash.com/photos/white-and-brown-living-room-set-85pCvDWDMmI), [יפני](https://unsplash.com/photos/a-room-with-a-table-and-rugs-on-the-floor-c6NOIRunSbI), [תעשייתי](https://unsplash.com/photos/modern-open-plan-loft-apartment-with-dining-area-and-kitchen-tqCfLSHgaIo), [מינימליסטי](https://unsplash.com/photos/gray-2-seat-sofa-near-brown-wooden-coffee-table-77JACslA8G0), [ים-תיכוני](https://unsplash.com/photos/living-room-with-vaulted-wood-ceiling-H9-YP66hHao), [מסך פתיחה](https://unsplash.com/photos/a-living-room-filled-with-furniture-and-a-mirror-c0JoR_-2x3E), [מסך כניסה](https://unsplash.com/photos/modern-living-room-with-minimalist-furniture-and-decor-e0oJLc5FYsg).
