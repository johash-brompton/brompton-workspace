#!/bin/bash
# Alokai SDK Usage Audit Script
# Run this in your project root to discover all BigCommerce SDK methods you're using

set -e

echo "🔍 Auditing Alokai BigCommerce SDK Usage..."
echo "================================================"
echo ""

# Create output directory
OUTPUT_DIR="alokai-audit-results"
mkdir -p "$OUTPUT_DIR"

echo "📁 Output directory: $OUTPUT_DIR/"
echo ""

# 1. Find all SDK method calls
echo "1️⃣ Finding all BigCommerce SDK calls..."
grep -rn "sdk\.bigcommerce\|context\.bigcommerce" . \
  --include="*.vue" \
  --include="*.ts" \
  --include="*.js" \
  --exclude-dir=node_modules \
  --exclude-dir=.nuxt \
  --exclude-dir=dist \
  > "$OUTPUT_DIR/sdk-usage-full.txt" 2>/dev/null || true

if [ -s "$OUTPUT_DIR/sdk-usage-full.txt" ]; then
  CALL_COUNT=$(wc -l < "$OUTPUT_DIR/sdk-usage-full.txt")
  echo "   ✅ Found $CALL_COUNT SDK calls"
else
  echo "   ⚠️  No SDK calls found (might need to adjust search pattern)"
fi

# 2. Extract unique method names with frequency
echo "2️⃣ Extracting unique method names..."
grep -roh "sdk\.bigcommerce\.[a-zA-Z]*\|context\.bigcommerce\.[a-zA-Z]*" . \
  --include="*.vue" \
  --include="*.ts" \
  --include="*.js" \
  --exclude-dir=node_modules \
  --exclude-dir=.nuxt \
  --exclude-dir=dist \
  | sed 's/sdk\.bigcommerce\.\|context\.bigcommerce\.//g' \
  | sort | uniq -c | sort -rn \
  > "$OUTPUT_DIR/methods-by-frequency.txt" 2>/dev/null || true

if [ -s "$OUTPUT_DIR/methods-by-frequency.txt" ]; then
  METHOD_COUNT=$(wc -l < "$OUTPUT_DIR/methods-by-frequency.txt")
  echo "   ✅ Found $METHOD_COUNT unique methods"
  echo ""
  echo "   📊 Top 10 most used methods:"
  head -10 "$OUTPUT_DIR/methods-by-frequency.txt" | while read count method; do
    printf "      %3d × %s\n" "$count" "$method"
  done
else
  echo "   ⚠️  Could not extract method names"
fi

# 3. Find composables usage
echo ""
echo "3️⃣ Finding VueStorefront composables..."
grep -rn "use[A-Z][a-zA-Z]*" . \
  --include="*.vue" \
  --include="*.ts" \
  --include="*.js" \
  --exclude-dir=node_modules \
  --exclude-dir=.nuxt \
  --exclude-dir=dist \
  | grep -E "useBigCommerce|useProduct|useCart|useCategory|useCheckout|useCustomer|useWishlist|useReview|useUser" \
  > "$OUTPUT_DIR/composables-usage.txt" 2>/dev/null || true

if [ -s "$OUTPUT_DIR/composables-usage.txt" ]; then
  COMPOSABLE_COUNT=$(wc -l < "$OUTPUT_DIR/composables-usage.txt")
  echo "   ✅ Found $COMPOSABLE_COUNT composable uses"
else
  echo "   ℹ️  No composables found (might be using SDK directly)"
fi

# 4. Find middleware config
echo ""
echo "4️⃣ Finding middleware configuration..."
find . -name "middleware.config.*" \
  -not -path "*/node_modules/*" \
  -not -path "*/.nuxt/*" \
  > "$OUTPUT_DIR/middleware-configs.txt" 2>/dev/null || true

if [ -s "$OUTPUT_DIR/middleware-configs.txt" ]; then
  echo "   ✅ Found middleware config:"
  cat "$OUTPUT_DIR/middleware-configs.txt" | while read config; do
    echo "      - $config"
  done
  
  # Copy config contents
  while read config; do
    if [ -f "$config" ]; then
      cp "$config" "$OUTPUT_DIR/$(basename "$config")"
    fi
  done < "$OUTPUT_DIR/middleware-configs.txt"
else
  echo "   ⚠️  No middleware config found"
fi

# 5. Check integrations folder
echo ""
echo "5️⃣ Checking custom integrations..."
if [ -d "integrations" ]; then
  echo "   ✅ Found integrations folder"
  ls -la integrations/ > "$OUTPUT_DIR/integrations-structure.txt" 2>/dev/null || true
  
  # Find any custom BigCommerce code
  find integrations/ -type f \( -name "*.ts" -o -name "*.js" \) \
    > "$OUTPUT_DIR/integration-files.txt" 2>/dev/null || true
else
  echo "   ℹ️  No custom integrations folder"
fi

# 6. Create summary report
echo ""
echo "6️⃣ Creating summary report..."

cat > "$OUTPUT_DIR/SUMMARY.md" << 'EOF'
# Alokai BigCommerce SDK Audit Summary

## Quick Stats

EOF

# Add stats to summary
if [ -s "$OUTPUT_DIR/methods-by-frequency.txt" ]; then
  METHOD_COUNT=$(wc -l < "$OUTPUT_DIR/methods-by-frequency.txt")
  TOTAL_CALLS=$(awk '{sum+=$1} END {print sum}' "$OUTPUT_DIR/methods-by-frequency.txt")
  
  cat >> "$OUTPUT_DIR/SUMMARY.md" << EOF
- **Unique SDK Methods:** $METHOD_COUNT
- **Total SDK Calls:** $TOTAL_CALLS
- **Average Calls per Method:** $((TOTAL_CALLS / METHOD_COUNT))

EOF
fi

# Add method list to summary
if [ -s "$OUTPUT_DIR/methods-by-frequency.txt" ]; then
  cat >> "$OUTPUT_DIR/SUMMARY.md" << 'EOF'
## All Methods Used (by frequency)

| Method Name | Usage Count |
|-------------|-------------|
EOF
  
  while read count method; do
    printf "| %s | %d |\n" "$method" "$count" >> "$OUTPUT_DIR/SUMMARY.md"
  done < "$OUTPUT_DIR/methods-by-frequency.txt"
fi

# Add files list
cat >> "$OUTPUT_DIR/SUMMARY.md" << 'EOF'

## Files to Review

1. `sdk-usage-full.txt` - All SDK call locations
2. `methods-by-frequency.txt` - Methods sorted by usage
3. `composables-usage.txt` - VueStorefront composables
4. `middleware.config.*` - Middleware configuration
5. `integrations-structure.txt` - Custom integration files

## Next Steps

1. Review the method list above
2. Share this folder with Claude
3. Get your custom BigCommerce integration generated
4. Start implementation with Claude Code CLI

EOF

echo "   ✅ Created SUMMARY.md"

# 7. Final summary
echo ""
echo "================================================"
echo "✅ Audit Complete!"
echo "================================================"
echo ""
echo "📁 All results saved to: $OUTPUT_DIR/"
echo ""
echo "📋 Files created:"
ls -lh "$OUTPUT_DIR/" | tail -n +2 | awk '{printf "   - %-30s %s\n", $9, $5}'
echo ""

if [ -s "$OUTPUT_DIR/methods-by-frequency.txt" ]; then
  METHOD_COUNT=$(wc -l < "$OUTPUT_DIR/methods-by-frequency.txt")
  echo "📊 Summary:"
  echo "   - Found $METHOD_COUNT unique BigCommerce SDK methods"
  echo "   - Review $OUTPUT_DIR/SUMMARY.md for full report"
  echo ""
fi

echo "🚀 Next steps:"
echo "   1. Open $OUTPUT_DIR/SUMMARY.md to see your method list"
echo "   2. Share the entire $OUTPUT_DIR/ folder with Claude"
echo "   3. Get your custom integration code generated"
echo ""
echo "💡 Quick view of top methods:"
if [ -s "$OUTPUT_DIR/methods-by-frequency.txt" ]; then
  head -5 "$OUTPUT_DIR/methods-by-frequency.txt" | while read count method; do
    printf "   %3d × %s\n" "$count" "$method"
  done
fi
echo ""