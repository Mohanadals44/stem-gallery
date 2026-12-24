# Stem Gallery

A runnable florist storefront and design studio. The brand, catalog, capacities, package prices and photography are illustrative. The project includes no customer testimonials, store address or invented opening hours.

## Run locally

Use Node.js 24 or newer and npm.

```sh
npm ci
npm run dev
```

Open [the shop](http://127.0.0.1:5173/), [the studio](http://127.0.0.1:5173/#studio), [the budget builder](http://127.0.0.1:5173/#studio/budget) or [the dashboard](http://127.0.0.1:5173/#admin).

The dashboard requires the ADMIN_KEY from the local, ignored .env file. For a new installation, copy .env.example to .env and set a private key before starting. Blank keys disable the dashboard. The shared key is intended for a small staff demo. Use named staff access with revocation and audit logging before broader deployment.

An empty database is seeded on first use. Demo orders consume inventory in that database. To start a separate store, change DB_PATH and restart. Preserve the original file if it contains orders. The original product and flower positions in the catalog act as IDs. Preserve their order during migrations.

## Try the studio

Select **How it works** beside the Floral Studio title to open the guide. The same website controls are available at every browser width. Narrow windows stack the editor and bouquet summary below the preview.

The studio opens with two blush roses and one ivory rose, $12 at demo prices. New bouquets and catalog customizations start without paper or ribbon. **Clear bouquet** removes the stems, paper and ribbon. You can undo it.

Click a photo or drag it into the scene. Beside each photo, **+** adds a stem and **−** removes the most recently added stem of that variety. The number between them shows how many are in the bouquet. Select a colored dot to see that shade in the photo and use it for the next stem. Flowers already placed keep their colors. Select a flower head to replace or remove it. Drag the head to reposition it or drag the background to rotate.

**Your bouquet** lists stems and includes **Clear bouquet**. Use **⌘/Ctrl + Z** to undo a design change and add **Shift** to redo. The Budget tab builds a new mix within a limit including finishes and excluding delivery. Finish it for me adds to an existing mix.

Select **Continue to wrapping** when the flowers are ready. Choose optional paper, ribbon, a card and extras or keep **Bare** and **None**. **Back to flowers** hides the finishes while you work and keeps their cost in the total. Returning to wrapping or reopening a finished design restores your choices.

The preview can capture and share a design. Shared links contain the design in the URL fragment and exclude the card and ribbon notes. Saved designs, hearts, and bag contents use this browser’s local storage. Customer order history uses the signed-in session. Guest customers should retain the private tracking link.

For a fuller example, open [Blush Garden](http://127.0.0.1:5173/#studio/blush). Add ivory paper and blush silk ribbon to the 20 stems to match the [photo](docs/blush-garden.jpg) and [studio animation](docs/blush-garden.mp4). The film was captured frame by frame in the studio with the controls hidden, at 24 frames per second. Playback speed in the live editor depends on the device. The wrap follows the lower edges of the flowers as the design changes. Vases and boxes use the chosen wrap color on the container. The paper and bow use approximate geometry, so check manually positioned flowers from multiple angles.

Earlier [studio](docs/studio-motion.mp4) and [wrapping](docs/studio-finishing.mp4) films show the previous 11-stem design. Choose **Preview bouquet** and **Detail** to see the petals close up. Choose **Full** to reset the view. The studio skips the automatic rotation and unfolding animation when reduced motion is enabled. Download preview saves the current angle with the studio background. The florist’s preparation sheet uses three neutral-background views.

The [original preview](docs/studio-before.png) and [revised preview](docs/studio-after.png) show the same eight stems. Each bloom has its own geometry and color gradients. Flower centers are spaced on a curved surface, then the stems bend toward a common tie. Loading a saved design preserves the small variations in each stem.

Three.js loads in a separate route bundle. The procedural meshes include roses, peonies, tulips, sunflowers, daisies, baby’s breath, eucalyptus, spray roses, hydrangeas, snapdragons and astilbe. In WebGL, the renderer uses textured petals and leaves, shadow maps, depth-based focus and shading between folds. [Image sources and prompts](docs/photography.md) include the studio background and texture maps. A lower-resolution CPU renderer uses the same meshes without WebGL. Stem spacing and dimensions are approximate. The scene uses simplified materials, lighting and collision avoidance. The florist should review designs for feasibility. This implementation does not claim photorealism or a certified device frame rate.

## Verify

Run `npm run test:fps` with Chrome visible in the foreground on a display running at 60 Hz or higher. The benchmark scrolls the homepage and flower catalog at 1,200 CSS pixels per second in a 1440 × 900 window at 2× pixel density. It reports changes in scroll position sampled on animation frames, not physical display presentation. The target is 60 FPS, with a passing tolerance of at least 57 FPS and a 95th-percentile interval of at most 20 ms. This check does not open the bouquet builder.

```sh
npm test
npm run test:browser
```

The first command runs catalog and service tests. The second runs the TypeScript and Vite production build and launches installed Google Chrome through Playwright. The browser suite uses an isolated in-memory database on port 5284. Service tests use port 5286. Browser tests cover a desktop WebGL session and a phone-sized viewport with WebGL disabled. Set SHOTS=1 to write local QA captures to /tmp.

## Operations

The app uses React and TypeScript, an Express server and SQLite. Run npm run build and npm start to serve the compiled website and API from one persistent Node process. The default host is loopback. For a hosted instance set HOST and PORT, terminate HTTPS, provide a durable writable directory for DB_PATH and schedule backups. Set the process timezone to the shop's local timezone. The hash routes work without rewrites. A static-only host cannot handle the shop API. The demo has not been deployed.

1. In Store & pricing enter the address, published contact, store hours, story, fees, discount, postal codes and closed dates. Blank postal codes currently allow every destination. Closed dates govern online booking separately from the free-text opening hours.
2. Review pricing, stem counts, seasonal labels, available colors, gift stock, recipes and product photos. Stock controls availability. The season label is a discovery filter. Product photos are illustrative, including the [generated catalog and campaign photos](docs/photography.md). Confirm names, sizes, inclusions and substitutions with the florist. The 3D editor is limited to hand bouquets, vases and boxes of up to 36 stems. Specialized memorial and wearable pieces use order notes.
3. For each custom order open its preparation sheet under Orders. Each sheet lists the per-item recipe and three reference views. Change status and publish the actual finished photo to the customer’s tracking page. Wedding and contact forms populate Inquiries. No email or SMS service is configured.
4. Without Stripe credentials checkout accepts labeled demo orders. Use a separate database and test credentials first. Set STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, ADMIN_KEY and SITE_URL (HTTPS origin without trailing slash). Register /api/webhook for checkout.session.completed, checkout.session.async_payment_succeeded and checkout.session.expired. Use card payments. Verify successful, canceled and expired checkouts, webhook delivery and stock restoration before enabling live sales. The app reserves inventory before creating the [hosted Checkout session](https://docs.stripe.com/payments/checkout/managing-limited-inventory) and verifies [Stripe signatures](https://docs.stripe.com/webhooks/signature) on webhook delivery. A canceled session can hold inventory until expiration. Reconcile interrupted requests or missed webhook deliveries with the Stripe dashboard.
5. Establish store-specific tax, delivery capacity, privacy, refunds, account recovery and notification processes before launch. No tax is calculated by this demo. Test on actual target phones, confirm that the production brand and images represent the shop, and collect genuine reviews with permission.
