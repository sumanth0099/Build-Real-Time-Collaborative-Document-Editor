/**
 * CRDT Unit Tests — Vitest
 * Tests the core conflict-resolution logic of Yjs without any browser or network.
 * Validates that concurrent operations from multiple local Y.Doc instances
 * deterministically converge to the same final state.
 */
import { describe, it, expect } from 'vitest';
import * as Y from 'yjs';

// ─── Helper: exchange all updates between two docs ────────────────────────────

function syncDocs(docA: Y.Doc, docB: Y.Doc): void {
  // A → B
  const updateA = Y.encodeStateAsUpdate(docA);
  Y.applyUpdate(docB, updateA);

  // B → A
  const updateB = Y.encodeStateAsUpdate(docB);
  Y.applyUpdate(docA, updateB);
}

function getDocText(doc: Y.Doc): string {
  return doc.getXmlFragment('document').toString();
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('CRDT Convergence Tests', () => {

  it('two fresh documents start empty and converge', () => {
    const docA = new Y.Doc();
    const docB = new Y.Doc();

    syncDocs(docA, docB);

    expect(getDocText(docA)).toEqual(getDocText(docB));
  });

  it('concurrent inserts from two separate docs merge without loss', () => {
    const docA = new Y.Doc();
    const docB = new Y.Doc();

    // Apply the same base state to both docs
    const yTextA = docA.getText('test');
    const yTextB = docB.getText('test');

    // Both clients independently make edits
    docA.transact(() => { yTextA.insert(0, 'Hello '); });
    docB.transact(() => { yTextB.insert(0, 'World'); });

    // Exchange updates — simulate the WebSocket relay
    const updateFromA = Y.encodeStateAsUpdate(docA);
    const updateFromB = Y.encodeStateAsUpdate(docB);

    Y.applyUpdate(docA, updateFromB);
    Y.applyUpdate(docB, updateFromA);

    // Both docs must contain the same merged text
    const resultA = yTextA.toString();
    const resultB = yTextB.toString();

    expect(resultA).toEqual(resultB);
    // Both "Hello " and "World" must be present (no data loss)
    expect(resultA).toContain('Hello ');
    expect(resultA).toContain('World');
  });

  it('sequential updates propagate correctly', () => {
    const docA = new Y.Doc();
    const docB = new Y.Doc();
    const yTextA = docA.getText('test');
    const yTextB = docB.getText('test');

    // A types first
    docA.transact(() => { yTextA.insert(0, 'Apple'); });

    // Sync A → B
    Y.applyUpdate(docB, Y.encodeStateAsUpdate(docA));

    // B types after receiving A's state
    docB.transact(() => { yTextB.insert(yTextB.length, ' Banana'); });

    // Sync B → A
    Y.applyUpdate(docA, Y.encodeStateAsUpdate(docB));

    expect(yTextA.toString()).toBe('Apple Banana');
    expect(yTextB.toString()).toBe('Apple Banana');
  });

  it('three concurrent inserts all converge to the same state', () => {
    const docs = [new Y.Doc(), new Y.Doc(), new Y.Doc()];
    const texts = docs.map((d) => d.getText('test'));

    docs[0].transact(() => { texts[0].insert(0, 'Foo'); });
    docs[1].transact(() => { texts[1].insert(0, 'Bar'); });
    docs[2].transact(() => { texts[2].insert(0, 'Baz'); });

    // Full sync: each doc shares its state with all others
    const updates = docs.map((d) => Y.encodeStateAsUpdate(d));
    for (const doc of docs) {
      for (const update of updates) {
        Y.applyUpdate(doc, update);
      }
    }

    const results = texts.map((t) => t.toString());

    // All three must be equal
    expect(results[0]).toEqual(results[1]);
    expect(results[1]).toEqual(results[2]);

    // All three words must be present
    expect(results[0]).toContain('Foo');
    expect(results[0]).toContain('Bar');
    expect(results[0]).toContain('Baz');
  });

  it('deletes are synced correctly without corrupting remaining text', () => {
    const docA = new Y.Doc();
    const docB = new Y.Doc();
    const yTextA = docA.getText('test');
    const yTextB = docB.getText('test');

    // A creates text, both sync
    docA.transact(() => { yTextA.insert(0, 'Hello World'); });
    syncDocs(docA, docB);

    expect(yTextB.toString()).toBe('Hello World');

    // A deletes 'Hello '
    docA.transact(() => { yTextA.delete(0, 6); });

    // Sync the delete to B
    syncDocs(docA, docB);

    expect(yTextA.toString()).toBe('World');
    expect(yTextB.toString()).toBe('World');
  });

  it('UndoManager only undoes local changes, not remote ones', () => {
    const docA = new Y.Doc();
    const docB = new Y.Doc();

    const textA = docA.getText('test');
    const textB = docB.getText('test');

    // trackedOrigins: only track transactions with origin === 'local-A'
    // Remote updates applied via Y.applyUpdate use null origin — NOT tracked
    const LOCAL_ORIGIN = 'local-A';
    const undoA = new Y.UndoManager(textA, {
      captureTimeout: 0,
      trackedOrigins: new Set([LOCAL_ORIGIN]),
    });

    // A types "Apple" with the local origin — THIS will be tracked by undoA
    docA.transact(() => {
      textA.insert(0, 'Apple');
    }, LOCAL_ORIGIN);

    // Sync A → B
    Y.applyUpdate(docB, Y.encodeStateAsUpdate(docA));
    expect(textB.toString()).toBe('Apple');

    // B types " Banana"
    textB.insert(textB.length, ' Banana');

    // Sync B's "Banana" change to A — this uses default (null) origin → NOT tracked
    Y.applyUpdate(docA, Y.encodeStateAsUpdate(docB));
    expect(textA.toString()).toBe('Apple Banana');

    // A undoes — should only undo "Apple" (the LOCAL_ORIGIN transaction)
    // " Banana" came via applyUpdate (null origin) and is NOT in the undo stack
    undoA.undo();

    const resultA = textA.toString().trim();
    expect(resultA).toContain('Banana');
    expect(resultA).not.toContain('Apple');
  });

  it('offline edits merge when reconnected', () => {
    const docA = new Y.Doc(); // goes offline
    const docB = new Y.Doc(); // stays online
    const docServer = new Y.Doc(); // simulates server

    const textA = docA.getText('test');
    const textB = docB.getText('test');
    const textServer = docServer.getText('test');

    // Initial sync — everyone has same empty doc
    const baseUpdate = Y.encodeStateAsUpdate(docServer);
    Y.applyUpdate(docA, baseUpdate);
    Y.applyUpdate(docB, baseUpdate);

    // A goes offline — types "Offline text"
    docA.transact(() => { textA.insert(0, 'Offline text'); });

    // B (online) types " Online text" and syncs with server
    docB.transact(() => { textB.insert(0, ' Online text'); });
    Y.applyUpdate(docServer, Y.encodeStateAsUpdate(docB));

    // A comes back online — sends its offline state to server
    Y.applyUpdate(docServer, Y.encodeStateAsUpdate(docA));

    // Server broadcasts merged state to all
    const mergedUpdate = Y.encodeStateAsUpdate(docServer);
    Y.applyUpdate(docA, mergedUpdate);
    Y.applyUpdate(docB, mergedUpdate);

    // All clients converge to the same merged state
    expect(textA.toString()).toEqual(textServer.toString());
    expect(textB.toString()).toEqual(textServer.toString());
    expect(textA.toString()).toContain('Offline text');
    expect(textA.toString()).toContain('Online text');
  });

  it('binary state serialization round-trips correctly', () => {
    const doc = new Y.Doc();
    const text = doc.getText('test');

    doc.transact(() => { text.insert(0, 'Persistent content'); });

    // Serialize to binary (as done for localStorage)
    const encoded = Y.encodeStateAsUpdate(doc);

    // Restore into a new doc
    const restoredDoc = new Y.Doc();
    Y.applyUpdate(restoredDoc, encoded);

    expect(restoredDoc.getText('test').toString()).toBe('Persistent content');
  });

});
