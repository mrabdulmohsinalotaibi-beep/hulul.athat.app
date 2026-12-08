import { DatabaseSync } from 'node:sqlite';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

export async function createCmsFixture() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(`
    CREATE TABLE cms_articles(
      id INTEGER PRIMARY KEY, title TEXT NOT NULL, categories TEXT NOT NULL, body TEXT NOT NULL,
      status TEXT NOT NULL, previous_status TEXT, revision INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE cms_audit(
      id INTEGER PRIMARY KEY, article_id INTEGER NOT NULL, action TEXT NOT NULL,
      actor TEXT NOT NULL, snapshot TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE traffic(day TEXT, page TEXT, views INTEGER, sessions INTEGER, PRIMARY KEY(day,page));
  `);
  const ctx={window:{}};
  for(const p of ['catalog.js','articles-a.js','articles-b.js','huduri.js','education-guides.js'])
    runInNewContext(await readFile(new URL('../'+p,import.meta.url),'utf8'),ctx);
  const seed=sqlite.prepare("INSERT INTO cms_articles(id,title,categories,body,status) VALUES(?,?,?,?,'published')");
  for(const a of ctx.window.CATALOG) seed.run(a.id,a.title,JSON.stringify(a.categories),ctx.window.ARTICLES[a.id]);
  const prepare=(query,...args)=>({
    bind:(...next)=>prepare(query,...next),
    all:async()=>({results:sqlite.prepare(query).all(...args)}),
    first:async()=>sqlite.prepare(query).get(...args)??null,
    run:async()=>({meta:sqlite.prepare(query).run(...args)}),
  });
  return {sqlite, env:{TRAFFIC:{prepare, async batch(statements){
    sqlite.exec('BEGIN');
    try{const value=[];for(const s of statements)value.push(await s.run());sqlite.exec('COMMIT');return value}
    catch(error){sqlite.exec('ROLLBACK');throw error}
  }}}};
}
