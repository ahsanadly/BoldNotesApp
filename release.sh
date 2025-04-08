#!/bin/bash
set -e

# Step 1: Stage changes and create initial commit
git add .
echo "Enter commit message:"
read commit_message
git commit -m "$commit_message"

# Step 2: Bump version (will create a version tag)
APP_VERSION=$(npm version patch)

# Step 3: Push changes
git push && git push --tags

# Step 4: Sync version to Info.plist
npx react-native-version

# Step 5: Trigger Fastlane release
cd ios && fastlane release
