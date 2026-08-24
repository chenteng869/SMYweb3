#!/bin/bash
# Bundle Size Analysis Script
# Usage: ./scripts/analyze-bundle.sh

echo "=========================================="
echo "  WOPC Bundle Size Analysis"
echo "=========================================="
echo ""

# Analyze Admin Web bundle
if [ -d "apps/admin-web/dist" ]; then
  echo "📦 Admin Web Bundle:"
  du -sh apps/admin-web/dist/* 2>/dev/null | sort -hr | head -20
  echo ""
fi

# Analyze H5 App bundle
if [ -d "apps/h5-app/dist" ] || [ -d "apps/h5-app/build" ]; then
  echo "📱 H5 App Bundle:"
  (du -sh apps/h5-app/dist/* 2>/dev/null || du -sh apps/h5-app/build/* 2>/dev/null) | sort -hr | head -20
  echo ""
fi

# Check for large node_modules
echo "📊 Largest Dependencies (node_modules):"
du -sh node_modules/*/ 2>/dev/null | sort -hr | head -15
echo ""

# Total bundle size estimate
echo "💾 Total Build Output:"
du -sh apps/admin-web/dist apps/h5-app/dist apps/h5-app/build 2>/dev/null
echo ""

echo "✅ Analysis complete"
