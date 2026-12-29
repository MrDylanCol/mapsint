<p align="center">
  <img src="docs/logo.png" alt="MAPSINT: OSINT for Google Maps" width="200">
</p>

# MAPSINT

Google Maps does not let you search a place's photos or reviews by date. This browser extension adds that: filter photos by when they were taken or uploaded, see where each taken date comes from, and filter reviews by their exact date, which Maps shows only as "4 months ago".

## Install

**Firefox 140 or later**

Install it from [Firefox Add-ons](https://addons.mozilla.org/firefox/addon/mapsint/), then reload any open Google Maps tab. New versions reach the store after Mozilla publishes them, so it can be behind this repository.

**Chrome, Chromium and similar browsers**

MAPSINT is not in the Chrome Web Store yet, so load it from this folder.

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and select this folder.
3. Reload any Google Maps tab that was already open.

## Use

### Photos

1. Sign in to Google Maps. Without an account, Maps shows only a few photos.
2. Open a place and click its main photo.
3. Click **Photo dates** at the top right. The number is how many photos are loaded.
4. Click **Load more photos** to load the rest of the gallery.
5. Set the filters. Click a result to open the photo in Maps, or **Search image** to look for it with Google Lens.
6. Click **Export CSV** to save the results to a file.

### Photo filters

A photo must match every filter you set. **Clear filters** resets them all.

| Filter | What it does |
|--------|--------------|
| **Date** | Chooses the date used by **Order**, **From** and **To**: taken or uploaded |
| **Order** | Newest or oldest first |
| **From**, **To** | Date range, both days included. Either one can be empty |
| **Time taken** | Day (6:00–17:59), night (18:00–5:59) or custom hours, which can cross midnight |
| **Day taken** | Weekdays, weekend or one day of the week |
| **Month taken** | One month, in any year |
| **Date source** | Camera, or doubtful. See [Can I trust the date?](#can-i-trust-the-date) |
| **Type** | Photos or videos |
| **Contributor** | Part of the name, ignoring case and accents |

### Examples

| To find | Set |
|---------|-----|
| How a viewpoint looks at night | **Time taken**: Night |
| How busy a place gets on Saturday mornings | **Day taken**: Saturday. **Time taken**: Custom, 08:00 to 12:00 |
| What a park looks like in October | **Month taken**: October |
| Whether a restaurant changed recently | **Date**: Taken. **From**: a recent date |

### Can I trust the date?

Google usually gives a taken date, but for some photos it only repeats the upload date. MAPSINT compares it with the data stored in the image and shows the result on each photo:

| Label | CSV value | Meaning |
|-------|-----------|---------|
| Date from the camera | `camera` | The image holds a capture time |
| Probably the upload date | `probably_upload` | No capture time, and both dates are the same |
| Date not confirmed | `unconfirmed` | No capture time, but Google gives a different taken date |
| Later than the upload date | `after_upload` | Taken more than a day after it was uploaded, which is impossible |

A date from the camera is a clue, not proof: the camera clock can be wrong and image data can be edited.

### Reviews

1. Open a place and click its **Reviews** tab.
2. Click **Review dates** at the top right.
3. Click **Load more reviews** to load more.
4. Set the filters. **Open review** shows the review in Maps, and **Export CSV** saves the results.

| Filter | What it does |
|--------|--------------|
| **From**, **To** | Date the review was posted, both days included. Either one can be empty |
| **Order** | Newest or oldest first |
| **Rating** | One exact number of stars |
| **Edits** | Only reviews changed after they were posted |
| **Text contains** | Words in the review, ignoring case and accents |

The panel shows dates in your time zone. Maps keeps only the current text of an edited review, so you cannot see what it said before.

### Export photos

**Export CSV** saves the photos that match the filters, in the order shown. It first loads any missing dates and times, so an empty cell means the value is unknown.

| Column | Content |
|--------|---------|
| `photo_url` | Link to the photo in Google Maps |
| `taken_date`, `taken_time` | When it was taken. The time is what the camera clock showed |
| `uploaded_date` | When it was uploaded |
| `latitude`, `longitude` | Location that Google Maps gives for the photo. It is often the place's, not the exact spot |
| `exported_at` | When you exported it, in UTC |
| `date_source` | Where the taken date comes from, as in the table above |

Contributor names are left out on purpose.

### Export reviews

| Column | Content |
|--------|---------|
| `review_url` | Link to the review in Google Maps |
| `posted_at`, `edited_at` | Exact times in UTC. `edited_at` is empty if the review was never edited |
| `rating` | 1 to 5 |
| `text` | Current text. A `'` is added before text that a spreadsheet would run as a formula |
| `exported_at` | When you exported it, in UTC |

Author names are left out on purpose, but the text can still mention people.

## Limits

- Filters and exports include only loaded photos and reviews.
- Some photos have no taken date or time. A filter that needs the missing value hides them, and the panel shows how many.
- Times are what the camera clock showed. Day and night use fixed hours, not the actual sunrise and sunset.
- The data comes from undocumented Google Maps responses. If Google changes them, the extension can stop working until it is updated.

## Privacy

The extension sends requests only to Google. It has no servers or analytics, and the data disappears when you close or reload the tab, except the files you export. See the [privacy policy](PRIVACY.md).

## How it works

1. Maps requests the photo list, and the extension reads a copy of the response. The list includes upload dates.
2. The extension requests each photo's details from Google Maps to get the taken date and contributor.
3. It downloads a small thumbnail of each photo, usually about 3 KB, and reads the capture time stored inside (EXIF).
4. It filters and sorts the photos in the open tab.
5. Reviews work like step 1. Their exact dates come in the same response, so they need no extra requests.

Steps 2 and 3 run a few requests at a time and stop at the first failure. **Try again** resumes them.

| File | Responsibility |
|------|----------------|
| `src/page-hook.js` | Copies the photo and review responses Maps receives, without changing them |
| `src/parser.js` | Translates Google's format. If Google changes it, fix it here |
| `src/exif.js` | Reads the capture time from a thumbnail |
| `src/filter.js` | Filters and sorts |
| `src/export.js` | Creates the CSV files |
| `src/meta-loader.js` | Queues the requests for details and thumbnails |
| `src/maps-gallery.js` | Opens photos and scrolls the gallery and the review list |
| `src/ui.js` | Interface parts shared by both panels |
| `src/panel.js`, `src/content.js` | Photo panel, and the code that connects its parts |
| `src/reviews-panel.js`, `src/reviews.js` | The same for reviews |

## Development

There is no build step or dependency to install. After changing the code, reload the extension and then the Google Maps tab. To test it in Firefox, open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on** and select `manifest.json`. Firefox removes it when it restarts.

```bash
npm test         # unit tests, needs Node.js
npm run package  # creates dist/mapsint.zip for both stores, needs zip
```

## License

Copyright (C) 2026 Dylan Ospina. Licensed under the [GNU General Public License v3.0](LICENSE): you can use, change and share the code, but if you distribute a modified version, you must publish its source under the same license.
