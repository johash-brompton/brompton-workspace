import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

function channel(value) {
  const scaled = value / 255;
  return scaled <= 0.04045 ? scaled / 12.92 : ((scaled + 0.055) / 1.055) ** 2.4;
}

function luminance(hex) {
  const value = hex.replace('#', '');
  const red = channel(parseInt(value.slice(0, 2), 16));
  const green = channel(parseInt(value.slice(2, 4), 16));
  const blue = channel(parseInt(value.slice(4, 6), 16));
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(foreground, background) {
  const lighter = Math.max(luminance(foreground), luminance(background));
  const darker = Math.min(luminance(foreground), luminance(background));
  return (lighter + 0.05) / (darker + 0.05);
}

test('robot text colours clear WCAG AA on both themes', () => {
  assert.ok(contrast('#f1f5f9', '#121721') >= 4.5);
  assert.ok(contrast('#f1f5f9', '#181f2c') >= 4.5);
  assert.ok(contrast('#0f172a', '#ffffff') >= 4.5);
  assert.ok(contrast('#0f172a', '#f1f5f9') >= 4.5);
});

test('the role badge uses primary text rather than the raw accent as its label colour', () => {
  const css = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'public', 'styles.css'), 'utf8');
  const rule = css.slice(css.indexOf('.robot-role-badge {'), css.indexOf('.robot-zone-pill'));
  assert.match(rule, /color:\s*var\(--text-primary\)/);
});

test('long bubble text wraps and is clipped inside the rounded thought bubble', () => {
  const css = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'public', 'styles.css'), 'utf8');
  const ruleFor = (selector) => {
    const start = css.indexOf(`${selector} {`);
    assert.ok(start >= 0, selector);
    return css.slice(start, css.indexOf('}', start));
  };
  const bubble = ruleFor('.robot-bubble');
  assert.match(bubble, /overflow-wrap:\s*anywhere/);
  assert.match(bubble, /-webkit-line-clamp:\s*3/);
  assert.doesNotMatch(bubble, /text-wrap:\s*balance/);
  const thought = ruleFor('.robot-thought');
  assert.match(thought, /overflow:\s*hidden/);
  assert.match(thought, /border-radius:\s*inherit/);
  assert.match(ruleFor('.robot-hook-hint'), /overflow-wrap:\s*anywhere/);
  assert.match(ruleFor('.robot-reply-snippet'), /overflow-wrap:\s*anywhere/);
});
