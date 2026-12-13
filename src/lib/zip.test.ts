import { describe, expect, it } from 'vitest';
import { createZip } from './zip';

const decoder = new TextDecoder();

describe('createZip', () => {
  it('writes a valid STORE-method archive with every file and its bytes', () => {
    const files = [
      { path: 'src/App.tsx', content: 'export default function App() {}' },
      { path: 'src/styles.css', content: '.app { color: red; }' },
    ];
    const bytes = createZip(files);
    const view = new DataView(bytes.buffer);

    expect(view.getUint32(0, true)).toBe(0x04034b50); // local file header
    expect(view.getUint16(8, true)).toBe(0); // STORE, no compression
    const text = decoder.decode(bytes);
    for (const file of files) {
      expect(text).toContain(file.path);
      expect(text).toContain(file.content);
    }
    expect(text).toContain('.app { color: red; }');
  });

  it('encodes UTF-8 file names and handles an empty archive', () => {
    const archive = createZip([{ path: 'src/日本語.md', content: 'héllo' }]);
    expect(decoder.decode(archive)).toContain('src/日本語.md');
    expect(createZip([]).length).toBe(22); // end-of-central-directory only
  });
});
