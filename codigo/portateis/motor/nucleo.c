#include "nucleo.h"
#include <string.h>
#include <math.h>
#include <zlib.h>
#define MPS 96.f
#define GRAV (9.8f*MPS*3)
#define ALINHA(n) (((n)+31u)&~31u)
static float limf(float v, float a, float b) { return v < a ? a : v > b ? b : v; }
static float sinal(float v) { return v > 0 ? 1.f : v < 0 ? -1.f : 0.f; }

uint32_t hash_nome(const char *s) { uint32_t h = 0; for (; *s; s++) { uint32_t c = (uint8_t)*s; if (c >= 'A' && c <= 'Z') c += 32; h = c + (h << 6) + (h << 16) - h; } return h; }
static void *z_mem(void *o, uInt a, uInt b) { (void)o; return plat_mem((size_t)a * b); }
static void z_solta(void *o, void *p) { (void)o; plat_solta(p); }
int abre(uint8_t *dst, uint32_t n, const uint8_t *src, uint32_t comp) {
  z_stream z; int r; memset(&z, 0, sizeof z); z.zalloc = z_mem; z.zfree = z_solta; z.next_in = (Bytef *)src; z.avail_in = comp; z.next_out = dst; z.avail_out = n;
  if (inflateInit(&z) != Z_OK) return 0;
  r = inflate(&z, Z_FINISH); inflateEnd(&z); return r == Z_STREAM_END && z.total_out == n;
}

// ---------- dados ----------
int fase_abre(Fase *f, const char *nome) {
  uint32_t n; uint8_t *m; memset(f, 0, sizeof *f);
  if (!plat_le(nome, 0, &f->cab, sizeof f->cab) || memcmp(f->cab.m, "SHK1", 4)) return 0;
  n = f->cab.ini - sizeof f->cab; if (!(m = plat_mem(n))) return 0;
  f->mem = m; if (!plat_le(nome, sizeof f->cab, m, n)) return 0;
  f->g = (Grupo *)m; f->c = (Pedaco *)(m + f->cab.ng * sizeof(Grupo)); f->p = (Pagina *)((uint8_t *)f->c + f->cab.nc * sizeof(Pedaco)); return 1;
}
void fase_fecha(Fase *f) { if (f->mem) plat_solta(f->mem); memset(f, 0, sizeof *f); }
int fisica_abre(Fisica *f, const char *nome) {   // SHF1, quantidades e as listas em sequencia
  uint32_t c[8]; uint8_t *m; memset(f, 0, sizeof *f); if (!plat_le(nome, 0, c, sizeof c) || memcmp(c, "SHF1", 4) || !(m = plat_mem(c[6]))) return 0;
  f->mem = m; if (!plat_le(nome, sizeof c, m, c[6])) return 0;
  f->nchao = c[1]; f->nteto = c[2]; f->npd = c[3]; f->npe = c[4]; f->nspawn = c[5];
  f->chao = (Seg *)m; f->teto = f->chao + f->nchao; f->pd = (Parede *)(f->teto + f->nteto); f->pe = f->pd + f->npd; f->spawn = (float (*)[2])(f->pe + f->npe); return 1;
}
void fisica_fecha(Fisica *f) { if (f->mem) plat_solta(f->mem); memset(f, 0, sizeof *f); }
int fonte_abre(Fonte *f, const char *pak, const char *nome) {
  struct { char nome[64]; uint32_t pos, n; } e; struct { char m[4]; uint32_t n; } c; uint32_t i, ini, k[2], ns, np, nq; uint8_t *b, *q; memset(f, 0, sizeof *f);
  if (!plat_le(pak, 0, &c, 8) || memcmp(c.m, "SHP1", 4)) return 0;
  ini = ALINHA(8 + 72 * c.n); for (i = 0; i < c.n; i++) { if (!plat_le(pak, 8 + 72 * i, &e, 72)) return 0; if (!strncmp(e.nome, nome, 64)) break; }
  if (i == c.n || !(b = plat_mem(e.n))) return 0;
  if (!plat_le(pak, ini + e.pos, b, e.n)) { plat_solta(b); return 0; }
  memcpy(k, b, 8); f->meta = plat_mem(k[1]); if (!f->meta || !abre(f->meta, k[1], b + 8, k[0])) { plat_solta(b); return 0; }
  q = f->meta; ns = *(uint16_t *)q; np = *(uint16_t *)(q + 2); nq = *(uint32_t *)(q + 4); (void)nq; f->ns = ns; f->npg = np; f->s = (Simbolo *)(q + 8); f->t = (TexInfo *)(f->s + ns); f->q = (Quad *)(f->t + np); strncpy(f->nome, nome, 63);
  if (np > 16) { plat_solta(b); return 0; }
  q = b + 8 + k[0]; for (i = 0; i < np; i++) { f->tex[i] = plat_mem(f->t[i].aberto); if (!f->tex[i] || !abre(f->tex[i], f->t[i].aberto, q, f->t[i].comp)) { plat_solta(b); return 0; } q += f->t[i].comp; }
  plat_solta(b); return 1;
}
int folha_abre(Folha *f, const char *pak, const char *nome) {
  struct { char nome[64]; uint32_t pos, tam, r; } e; struct { char m[4]; uint32_t n; } c; uint32_t i, ini, *k; uint8_t *b, *q; memset(f, 0, sizeof *f);
  if (!plat_le(pak, 0, &c, 8) || memcmp(c.m, "SHA2", 4)) return 0;
  ini = ALINHA(8 + 76 * c.n); for (i = 0; i < c.n; i++) { if (!plat_le(pak, 8 + 76 * i, &e, 76)) return 0; if (!strncmp(e.nome, nome, 64)) break; }
  if (i == c.n || !(b = plat_mem(e.tam))) return 0;
  f->mem = b; if (!plat_le(pak, ini + e.pos, b, e.tam)) return 0;
  k = (uint32_t *)b; f->n = k[0]; f->meta = plat_mem(k[2]); f->a = plat_mem(f->n * sizeof(Anim)); if (!f->meta || !f->a || !abre(f->meta, k[2], b + 12, k[1])) { f->n = 0; return 0; }
  memset(f->a, 0, f->n * sizeof(Anim)); strncpy(f->nome, nome, 63); q = b + ((12 + k[1] + 3) & ~3u);
  for (i = 0; i < (uint32_t)f->n; i++) { uint8_t *m = (uint8_t *)f->meta + 92 * i; Anim *a = f->a + i; uint32_t t[3]; a->c = (CabAnim *)m; memcpy(t, m + 80, 12); a->z = q + t[0]; a->comp = t[1]; a->aberto = t[2]; }
  return 1;
}
// animacoes abertas: lista da mais recente para a mais antiga; as antigas fecham entre quadros
static Anim *aIni, *aFim; uint32_t anim_mem; static uint32_t aRel;
static void tira(Anim *a) { if (a->ant) a->ant->seg = a->seg; else aIni = a->seg; if (a->seg) a->seg->ant = a->ant; else aFim = a->ant; a->ant = a->seg = NULL; }
static void poe_ini(Anim *a) { a->ant = NULL; a->seg = aIni; if (aIni) aIni->ant = a; else aFim = a; aIni = a; }
static void fecha_a(Anim *a) { if (!a->mem) return; tira(a); plat_solta(a->mem); anim_mem -= a->aberto; a->mem = NULL; a->s = NULL; a->f = NULL; a->k = NULL; a->p = NULL; }
int anim_garante(Anim *a) { uint8_t *b; a->uso = aRel; if (a->mem) { if (aIni != a) { tira(a); poe_ini(a); } return 1; } b = plat_mem(a->aberto); if (!b) return 0; if (!abre(b, a->aberto, a->z, a->comp)) { plat_solta(b); return 0; } a->mem = b; anim_mem += a->aberto; a->s = (uint32_t *)b; b += 4 * a->c->ns; a->f = (Quadro *)b; b += 8 * a->c->nf; a->k = b; b += 12 * a->c->nk; a->p = (Parte *)b; poe_ini(a); return 1; }
void anim_poupa(uint32_t teto) { aRel++; while (anim_mem > teto && aFim && aRel - aFim->uso > 2) fecha_a(aFim); }
void fonte_fecha(Fonte *f) { int i; for (i = 0; i < f->npg; i++) if (f->tex[i]) plat_solta(f->tex[i]); if (f->meta) plat_solta(f->meta); memset(f, 0, sizeof *f); }
void folha_fecha(Folha *f) { int i; for (i = 0; i < f->n; i++) fecha_a(f->a + i); if (f->a) plat_solta(f->a); if (f->meta) plat_solta(f->meta); if (f->mem) plat_solta(f->mem); memset(f, 0, sizeof *f); }
// ---------- animacoes ----------
static Entrada *tab_poe(Tabela *t, uint32_t h, int tipo) { int i = (h ^ h >> 15) & (t->tam - 1), n; for (n = 0; n < t->tam; n++, i = (i + 1) & (t->tam - 1)) if (!t->e[i].tipo || (t->e[i].h == h && t->e[i].tipo == tipo)) { t->e[i].h = h; t->e[i].tipo = tipo; return t->e + i; } return NULL; }
const Entrada *tab_acha(const Tabela *t, uint32_t h, int tipo) { int i = (h ^ h >> 15) & (t->tam - 1); for (; t->e[i].tipo; i = (i + 1) & (t->tam - 1)) if (t->e[i].h == h && t->e[i].tipo == tipo) return t->e + i; return NULL; }
int tab_acha2(const Tabela *t, uint32_t h, const Entrada **p, const Entrada **a) { int i = (h ^ h >> 15) & (t->tam - 1); *p = *a = NULL; for (; t->e[i].tipo; i = (i + 1) & (t->tam - 1)) if (t->e[i].h == h) { if (t->e[i].tipo == 1) *p = t->e + i; else if (t->e[i].tipo == 2) *a = t->e + i; } return 1; }   // as duas buscas de uma vez
void tabela_faz(Tabela *t, Fonte **fo, int nf, Folha **fa, const uint8_t *entra, int na) {   // a ultima fonte ganha
  int i, j, n = 0; Entrada *e; for (i = 0; i < nf; i++) n += fo[i]->ns; for (i = 0; i < na; i++) if (entra[i]) n += fa[i]->n; t->tam = 64; while (t->tam < n * 2) t->tam *= 2; t->e = plat_mem(t->tam * sizeof(Entrada)); memset(t->e, 0, t->tam * sizeof(Entrada));
  for (i = 0; i < nf; i++) for (j = 0; j < fo[i]->ns; j++) if ((e = tab_poe(t, fo[i]->s[j].h, 1))) { e->i = i; e->j = j; }
  for (i = 0; i < na; i++) if (entra[i]) for (j = 0; j < fa[i]->n; j++) if ((e = tab_poe(t, fa[i]->a[j].c->h, 2))) { e->i = i; e->j = j; }
}
float anim_dura(const Anim *a) { return a->c->nf / (a->c->fps > 0 ? a->c->fps : 30.f); }
void mat_mul(float o[6], const float p[6], const float q[6]) { o[0] = p[0]*q[0]+p[1]*q[3]; o[1] = p[0]*q[1]+p[1]*q[4]; o[2] = p[0]*q[2]+p[1]*q[5]+p[2]; o[3] = p[3]*q[0]+p[4]*q[3]; o[4] = p[3]*q[1]+p[4]*q[4]; o[5] = p[3]*q[2]+p[4]*q[5]+p[5]; }
void anim_pinta(const Tabela *t, Fonte **fo, Folha **fa, const Anim *a, int quadro, const float m[6], PintaPeca pinta, Gancho gancho, int fundo) {
  uint32_t i, base = 0, k; const Quadro *f; if (!a || !a->c->nf || fundo > 5 || !anim_garante((Anim *)a)) return;
  if (quadro >= a->c->nf) quadro = a->c->nf - 1;
  if (quadro < 0) quadro = 0;
  f = a->f + quadro; if (a->c->nk) for (i = 0; i < (uint32_t)quadro; i++) base += a->f[i].n;   // as cores usam a contagem original
  for (i = 0; i < f->n; i++) {
    const Parte *p = a->p + f->ini + i; float q[6], n[6], z[6], alfa = 1; const Entrada *e, *e2; uint32_t h; if (p->f == 65535) continue;
    h = a->s[p->s]; q[0] = p->m[0] / 3500.f; q[1] = p->m[1] / 3500.f; q[2] = p->t[0] / 16.f; q[3] = p->m[2] / 3500.f; q[4] = p->m[3] / 3500.f; q[5] = p->t[1] / 16.f; mat_mul(n, m, q);
    tab_acha2(t, h, &e, &e2); if (e2 && fa[e2->i]->a + e2->j != a) { anim_pinta(t, fo, fa, fa[e2->i]->a + e2->j, p->f, n, pinta, gancho, fundo + 1); continue; }
    if (gancho && !fundo && gancho(h, n)) continue;
    if (!e) continue;
    { const Fonte *F = fo[e->i]; const Simbolo *s = F->s + e->j; const Quad *d; if (!s->n) continue; d = F->q + s->ini + (p->f < s->n ? p->f : s->n - 1); if (d->p == 65535) continue;
      for (k = 0; k < a->c->nk; k++) if (*(uint32_t *)(a->k + 12 * k) == base + i) { alfa = limf(a->k[12 * k + 7] / 100.f, 0, 1); break; }
      if (alfa <= 0) continue;
      mat_mul(z, n, d->m); pinta(F, d, z, alfa); }
  }
}
int anim_peca(const Anim *a, int quadro, uint32_t h, float m[6]) { const Quadro *f; int i; if (!anim_garante((Anim *)a)) return 0; f = a->f + quadro; for (i = 0; i < f->n; i++) { const Parte *p = a->p + f->ini + i; if (p->f == 65535 || a->s[p->s] != h) continue; m[0] = p->m[0] / 3500.f; m[1] = p->m[1] / 3500.f; m[2] = p->t[0] / 16.f; m[3] = p->m[2] / 3500.f; m[4] = p->m[3] / 3500.f; m[5] = p->t[1] / 16.f; return 1; } return 0; }
// ---------- camera em perspectiva (lente() da versao web) ----------
void lente(const Fase *f, const Grupo *g, float vx, float vy, float z, float *sx, float *sy, float *l, float *b) {
  float LW = f->cab.larg, LH = f->cab.alto; *sx = *sy = z; if (g->p != 0) { *sx = 640 / (640 / z + g->p) * (LW + 2 * g->p) / g->lw; *sy = 360 / (360 / z + g->p) * (LH + 2 * g->p) / g->lh; }
  *l = vx / (LW - 1280 / z) * (g->lw - 1280 / *sx); *b = vy / (LH - 720 / z) * (g->lh - 720 / *sy);
}
