# RYAR Canvas — GitHub Pages package

This repository archive contains a complete static site in `site/`, including:

- RYAR Canvas main website with ROZENI and Design Bench portfolio entries
- Craft CMS development service, portfolio showcase, and private-note demo
- Design Bench retained as its own page at `/designbench/`
- RYAR Gaming static archive at `/gaming/`
- GitHub Pages Actions workflow at `.github/workflows/pages.yml`

## Publish

1. Extract this ZIP and create a GitHub repository.
2. Add the extracted files to the repository root and push to the `main` branch.
3. In **Settings → Pages**, choose **GitHub Actions** as the build and deployment source.
4. The included workflow deploys the existing `site/` folder on pushes to `main`.

`site/CNAME` is set to `ryarcanvas.online`. If you are not configuring that domain for this GitHub repository, remove `site/CNAME` before publishing and configure the desired GitHub Pages domain. DNS and GitHub repository settings must be configured separately.

## Private-note demo — privacy boundary

The Craft showcase note is stored in `localStorage` in the current browser profile only. It is not sent to the website or synced to another visitor's browser. It is **not encrypted or account-protected**; anyone using that same browser profile/device can access it. For confidential, multi-device or team use, replace the demo with authenticated Craft CMS users and server-side authorization/storage.

## Craft CMS showcase

This archive is a static website, not a Craft CMS installation. The Craft page advertises development services and demonstrates a browser-local note interaction; it does not create or connect to a live Craft CMS backend. The Craft showcase graphic is clearly illustrative, not a client-site screenshot.

## Gaming media status

The Gaming archive contains 1,917 article records. Its source export had many zero-byte image files. Matching originals were recovered from Drive for the image references where they were located and restored without inventing replacement media. **The archive currently has 17 non-empty article hero images; 1,900 of the 1,917 article hero image files are still zero-byte placeholders.** Those remaining images are not represented as recovered. See `GAMING-MEDIA-STATUS.md` for details.
