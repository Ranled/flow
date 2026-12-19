# FLOW Android APK Version Control & Release Wishlist

> **Current Latest APK:** `v1.2` (`versionCode 3`)  
> **Package ID:** `com.raianvallejo.flow`  
> **Version File:** `android/app/build.gradle`

---

## Mandatory Reminder Before Every APK Build

Every time a new FLOW Android APK is built, follow these steps so you always know which file is the latest:

1. **Bump the Android version** in `android/app/build.gradle`:
   - Increment `versionCode` by `+1` (e.g., `3` -> `4`) so Android allows seamless in-place upgrades without uninstalling.
   - Update `versionName` (e.g., `"1.2"` -> `"1.3"` for feature updates, or `"1.2.1"` for quick fixes).
2. **Name the APK with the version number** (keep a versioned copy):
   - Recommended filename format: `FLOW-Money-Tracker-v1.3.apk`
   - Optional latest alias: `FLOW-Money-Tracker.apk`
3. **Record the build below** in the **Version History** table with date, `versionCode`, `versionName`, filename, and key changes.
4. **Tag the release in Git** (optional but recommended):
   - `git tag -a v1.3 -m "FLOW Android APK v1.3"`

---

## APK Version History

| Version | `versionCode` | Date | APK Filename | Highlights / Changes |
| :--- | :---: | :--- | :--- | :--- |
| **v1.2** *(Latest)* | `3` | 2026-12 | `FLOW-Money-Tracker.apk` | Live 3D aquarium fish, flagship Dream Vault goals with boxed photo cropper & Trophy Shelf, Share Win duration |
| **v1.1** | `2` | 2026-12 | `FLOW-Money-Tracker.apk` | Upgraded vibrant live 3D Flow mascot, category/wallet/business editing & logos, upgrade data preservation |
| **v1.0** | `1` | 2026-12 | `FLOW-Money-Tracker.apk` | Initial signed offline Android APK (Personal & Business ledgers, Local Flow AI, Aquarium, Monochrome mode) |

---

## Next APK Release Wishlist (`v1.3`)

- [ ] Include the new **final glossy orange FLOW App Icon** (`public/logo.png` & Android mipmap/adaptive icons)
- [ ] Verify **Savings Goals** visibility & quick access on mobile/tablet
- [ ] Performance optimizations for 3D Flow companion (DPR cap `1.5`, off-screen pause, cached bounding rect)
- [ ] Beta tester feedback fixes
- [ ] Export versioned file as `FLOW-Money-Tracker-v1.3.apk` (`versionCode 4`, `versionName "1.3"`)
