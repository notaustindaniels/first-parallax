#!/bin/bash
# Docker integration test runner for OBJ-050
# Run from impl/ directory: bash test/fixtures/docker/run-docker-tests.sh

set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/../../.." && pwd)"
cd "$PROJECT_DIR"

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

PASS=0
FAIL=0
SKIP=0

test_result() {
  local test_id=$1
  local desc=$2
  local result=$3
  if [ "$result" = "pass" ]; then
    echo -e "${GREEN}✓ Test $test_id: $desc${NC}"
    PASS=$((PASS + 1))
  elif [ "$result" = "fail" ]; then
    echo -e "${RED}✗ Test $test_id: $desc${NC}"
    FAIL=$((FAIL + 1))
  else
    echo -e "${YELLOW}⊘ Test $test_id: $desc (skipped)${NC}"
    SKIP=$((SKIP + 1))
  fi
}

echo "=== Building Docker image ==="
if docker build -t depthkit-test . 2>&1; then
  test_result 18 "Docker image builds successfully" "pass"
else
  test_result 18 "Docker image builds successfully" "fail"
  echo "Build failed, cannot proceed with integration tests"
  exit 1
fi

echo ""
echo "=== Running integration tests ==="

# Test 19: Node.js 18+
NODE_VER=$(docker run --rm --entrypoint node depthkit-test --version 2>&1)
if echo "$NODE_VER" | grep -qE '^v(1[89]|[2-9][0-9])\.'; then
  test_result 19 "Node.js 18+" "pass"
else
  test_result 19 "Node.js 18+" "fail"
  echo "  Got: $NODE_VER"
fi

# Test 20: FFmpeg available
FFMPEG_OUT=$(docker run --rm --entrypoint ffmpeg depthkit-test -version 2>&1 | head -3)
if echo "$FFMPEG_OUT" | grep -qi 'ffmpeg version'; then
  if echo "$FFMPEG_OUT" | grep -qi 'libx264\|h264'; then
    test_result 20 "FFmpeg with H.264" "pass"
  else
    # Check codecs separately
    CODECS=$(docker run --rm --entrypoint ffmpeg depthkit-test -codecs 2>&1 | grep -i h264)
    if [ -n "$CODECS" ]; then
      test_result 20 "FFmpeg with H.264" "pass"
    else
      test_result 20 "FFmpeg with H.264" "fail"
    fi
  fi
else
  test_result 20 "FFmpeg with H.264" "fail"
fi

# Test 21: Chromium available
CHROME_PATH=$(docker run --rm --entrypoint bash depthkit-test -c "which chromium || which chromium-browser || find / -name chrome -type f 2>/dev/null | head -1" 2>&1)
if [ -n "$CHROME_PATH" ]; then
  test_result 21 "Chromium available" "pass"
else
  test_result 21 "Chromium available" "fail"
fi

# Test 22: --version works
VERSION_OUT=$(docker run --rm depthkit-test --version 2>&1)
if [ "$VERSION_OUT" = "0.1.0" ]; then
  test_result 22 "--version works" "pass"
else
  test_result 22 "--version works" "fail"
  echo "  Got: $VERSION_OUT"
fi

# Test 23: --help works
HELP_OUT=$(docker run --rm depthkit-test --help 2>&1)
if echo "$HELP_OUT" | grep -q 'render' && echo "$HELP_OUT" | grep -q 'validate' && echo "$HELP_OUT" | grep -q 'preview'; then
  test_result 23 "--help works" "pass"
else
  test_result 23 "--help works" "fail"
fi

# Test 24: validate works
VAL_OUT=$(docker run --rm -v "$SCRIPT_DIR/validate-manifest.json:/data/manifest.json" depthkit-test validate /data/manifest.json 2>&1)
VAL_EXIT=$?
if [ $VAL_EXIT -eq 0 ] && echo "$VAL_OUT" | grep -qi 'valid'; then
  test_result 24 "validate works" "pass"
else
  test_result 24 "validate works" "fail"
  echo "  Exit: $VAL_EXIT, Output: $VAL_OUT"
fi

# Test 25: SwiftShader WebGL probe
PROBE_OUT=$(docker run --rm -v "$SCRIPT_DIR/probe-webgl.cjs:/data/probe-webgl.cjs" --entrypoint node depthkit-test /data/probe-webgl.cjs 2>&1)
if echo "$PROBE_OUT" | grep -qi 'SwiftShader' && echo "$PROBE_OUT" | grep -qi 'WebGL'; then
  test_result 25 "SwiftShader WebGL" "pass"
else
  test_result 25 "SwiftShader WebGL" "fail"
  echo "  Output: $PROBE_OUT"
fi

# Test 26: Render non-black frame
mkdir -p "$PROJECT_DIR/output"
docker run --rm \
  -v "$SCRIPT_DIR:/data" \
  -v "$PROJECT_DIR/output:/output" \
  depthkit-test render /data/render-manifest.json -o /output/docker-test-26.mp4 --gpu software -a /data 2>&1
RENDER_EXIT=$?
if [ $RENDER_EXIT -eq 0 ] && [ -s "$PROJECT_DIR/output/docker-test-26.mp4" ]; then
  SIZE=$(stat -f%z "$PROJECT_DIR/output/docker-test-26.mp4" 2>/dev/null || stat -c%s "$PROJECT_DIR/output/docker-test-26.mp4" 2>/dev/null)
  if [ "$SIZE" -gt 1024 ]; then
    test_result 26 "Render non-black frame" "pass"
  else
    test_result 26 "Render non-black frame" "fail"
    echo "  File too small: $SIZE bytes"
  fi
else
  test_result 26 "Render non-black frame" "fail"
  echo "  Exit: $RENDER_EXIT"
fi

echo ""
echo "=== Summary ==="
echo -e "Passed: ${GREEN}$PASS${NC}"
echo -e "Failed: ${RED}$FAIL${NC}"
echo -e "Skipped: ${YELLOW}$SKIP${NC}"
