#!/bin/bash
set -e

# Step 1: Bump npm version
npm version patch # or minor/major

# Step 2: Sync version to Info.plist
npx react-native-version

# Step 3: Trigger Fastlane iOS release
cd ios && fastlane release
