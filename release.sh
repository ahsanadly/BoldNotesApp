#!/bin/bash
set -e

# Pre-step: Commit any current changes before bumping version
git add .
git commit -m "chore: pre-release cleanup" || echo "🧼 Nothing to commit"

# Step 1: Bump npm version (this now works because git is clean)
npm version patch

# Step 2: Commit version bump (npm already commits + tags, but we do it explicitly too)
git push && git push --tags

# Step 3: Sync version to Info.plist
npx react-native-version

# Step 4: Trigger Fastlane release
export APP_VERSION=$(node -p "require('./package.json').version")
cd ios && fastlane release
