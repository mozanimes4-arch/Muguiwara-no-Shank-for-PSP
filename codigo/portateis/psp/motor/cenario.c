// Cenario: paginas lidas numa segunda linha de execucao, sempre meia tela a frente da camera
#include <pspkernel.h>
#include <pspgu.h>
#include <malloc.h>
#include <stdlib.h>
#include <stdio.h>
#include <stdarg.h>
#include "psp.h"
#define LADO 512
#define TAMPG (1024 + LADO * LADO)
#define MAXV 64
#define ESCX .375f
#define ESCY (272.f / 720.f)
typedef struct { uint8_t *mem; volatile int pg; uint32_t usada; } Vaga; static Vaga vagas[MAXV]; static int nvagas; static volatile int16_t onde[1024]; static uint8_t quer[1024]; static Fase fase; static char nomeFase[40]; static uint8_t *lido; static uint32_t lidoN; static volatile int correr, ocupado, lidas, piorMs; int cen_faltam, cen_ultimas; static int faltaT, preparado; static float vx, vy, vz = .8f; static double vt;
static char fila[8][400]; static volatile int fw, fr; void registra(const char *f, ...) { va_list v; if (fw - fr >= 8) return; va_start(v, f); vsnprintf(fila[fw & 7], 400, f, v); va_end(v); fw++; }
const char *cen_estado(void) { static char b[120]; snprintf(b, sizeof b, "%s x%d, paginas %d/%d, lidas %d (pior %d ms), quadros com falta %d", fase.mem ? nomeFase + 6 : "-", (int)vx, nvagas, fase.cab.np, lidas, piorMs, faltaT); faltaT = 0; return b; }
int cen_carga(void) {
  int i, m = -1, v = -1; uint32_t velho = 0, t0; const Pagina *p; if (!correr) return 0; ocupado = 1; if (!correr) { ocupado = 0; return 0; }
  for (i = 0; i < fase.cab.np; i++) if (onde[i] == -1 && quer[i] && (m < 0 || quer[i] > quer[m])) m = i; if (m < 0) { ocupado = 0; return 0; }
  for (i = 0; i < nvagas; i++) { uint32_t idade; if (vagas[i].pg < 0) { v = i; break; } idade = quadroN - vagas[i].usada; if (idade > 3 && (quer[m] == 2 || !quer[vagas[i].pg]) && idade > velho) { velho = idade; v = i; } } if (v < 0) { ocupado = 0; return 0; }
  if (vagas[v].pg >= 0) { onde[vagas[v].pg] = -1; vagas[v].pg = -1; sceKernelDelayThread(40000); }
  t0 = us_agora(); p = fase.p + m; arena_zera(); if (p->comp > lidoN || p->aberto > TAMPG || !plat_le(nomeFase, fase.cab.ini + p->pos, lido, p->comp) || !abre(vagas[v].mem, p->aberto, lido, p->comp)) { onde[m] = -2; registra("ERRO na pagina %d de %s\n", m, nomeFase); } else { sceKernelDcacheWritebackRange(vagas[v].mem, TAMPG); vagas[v].usada = quadroN; vagas[v].pg = m; onde[m] = v; lidas++; }
  { int ms = (us_agora() - t0) / 1000; if (ms > piorMs) piorMs = ms; } ocupado = 0; return 1;
}
static void para(void) { correr = 0; do sceKernelDelayThread(2000); while (ocupado); }
void cen_solta(void) { int i; para(); g_espera(); fase_fecha(&fase); for (i = 0; i < nvagas; i++) { cor_esquece(vagas[i].mem); vagas[i].pg = -1; vagas[i].usada = 0; } if (lido) free(lido); lido = NULL; lidoN = 0; }
static int por_x(const void *a, const void *b) { const Pedaco *p = a, *q = b; return p->x != q->x ? p->x < q->x ? -1 : 1 : p->pg != q->pg ? (int)p->pg - (int)q->pg : (int)p->y - (int)q->y; }
int cen_abre(const char *f) { char n[40]; int k; uint32_t mx = 0; snprintf(n, sizeof n, "dados/%s.pak", f); if (fase.mem && !strcmp(n, nomeFase)) return 1; cen_solta(); strcpy(nomeFase, n); if (!fase_abre(&fase, n) || fase.cab.lado != LADO || fase.cab.np > 1024) return 0; for (k = 0; k < fase.cab.np; k++) if (fase.p[k].comp > mx) mx = fase.p[k].comp; lido = memalign(64, mx); if (!lido) return 0; lidoN = mx; for (k = 0; k < 1024; k++) { onde[k] = -1; quer[k] = 0; } preparado = 0; for (k = 0; k < fase.cab.ng; k++) qsort(fase.c + fase.g[k].ini, fase.g[k].qtd, sizeof(Pedaco), por_x); return 1; }
#define VAGAS 38
void cen_inicia(void) { while (nvagas < VAGAS && (vagas[nvagas].mem = memalign(64, TAMPG))) vagas[nvagas++].pg = -1; if (nvagas < VAGAS) js_fatal("memoria do cenario: esta PSP precisa de 64 MB (2000, 3000 ou Go)"); }   // reservadas no arranque: assim a memoria nao se parte aos bocados
void cen_vagas(void) { struct mallinfo m = mallinfo(); registra("%s aberta: %d paginas de %d; animacoes abertas %d KB; memoria usada %d KB\n", nomeFase, nvagas, fase.cab.np, (int)(anim_mem / 1024), (int)(m.uordblks / 1024)); correr = 1; }
void cen_conta(void) { static uint32_t q; if (cen_faltam && q != quadroN) faltaT++; q = quadroN; }
int cen_grupos(int *n) { int i; for (i = 0; i < fase.cab.ng; i++) n[i] = fase.g[i].n; return fase.cab.ng; }
void cen_vista(float x, float y, float z, double t) { static uint32_t q; if (q != quadroN) { extern uint32_t cen_t0; cen_t0 = us_agora(); q = quadroN; memset(quer, 0, fase.cab.np); cen_faltam = 0; } vx = x; vy = y; vz = z; vt = t; }
typedef struct { short u, v, x, y, z; } VC;
void cen_grupo(int i, float alfa) {
  const Grupo *g = fase.g + i; float sx, sy, l, b; uint32_t j; int k, nv = 0, npg = 0; static struct { VC a, b; int prox; } vis_[300]; static struct { int pg, ini, n; } pgs[64]; if (i >= fase.cab.ng || !nvagas) return; g_descarrega(); lente(&fase, g, vx, vy, vz, &sx, &sy, &l, &b); sceGuEnable(GU_TEXTURE_2D); sceGuTexMode(GU_PSM_T8, 0, 0, GU_TRUE); sceGuTexFilter(GU_LINEAR, GU_LINEAR); { uint32_t a = (uint32_t)(alfa * 255) & 255; sceGuColor(a * 0x01010101u); sceGuTexFunc(a == 255 ? GU_TFX_REPLACE : GU_TFX_MODULATE, GU_TCC_RGBA); } sceGuBlendFunc(GU_ADD, GU_FIX, GU_ONE_MINUS_SRC_ALPHA, 0xffffff, 0);
  uint32_t j0 = g->ini, j1 = g->ini + g->qtd; if (!(g->periodo > 0)) { float xa = ((-640 / sx + l) - g->x0) * g->gx - 130, xb = ((1920 / sx + l) - g->x0) * g->gx; uint32_t lo = j0, hi = j1; while (lo < hi) { uint32_t md = (lo + hi) / 2; if ((float)fase.c[md].x < xa) lo = md + 1; else hi = md; } j0 = lo; hi = j1; while (lo < hi) { uint32_t md = (lo + hi) / 2; if ((float)fase.c[md].x <= xb) lo = md + 1; else hi = md; } j1 = lo; }   // pedacos por ordem de x: so os que estao perto
  for (j = j0; j < j1; j++) {
    const Pedaco *c = fase.c + j; float x = sx * (g->x0 + c->x / g->gx - l), x2 = sx * (g->x0 + (c->x + c->w) / g->gx - l), y = 720 - sy * (g->topo - c->y / g->gy - b), y2 = 720 - sy * (g->topo - (c->y + c->h) / g->gy - b), per = g->periodo * sx, w = x2 - x; int n0 = 0, n1 = 0; if (y > 1080 || y2 < -360) continue;
    if (g->periodo > 0) { float d = (float)fmod(vt * g->vel, g->periodo) * sx; x -= d; x2 -= d; n0 = (int)floorf((-640 - x2) / per); n1 = (int)ceilf((1920 - x) / per); } else if (x > 1920 || x + w < -640) continue;
    for (k = n0; k <= n1; k++) { float X = x + k * per, X2 = x2 + k * per; int v, perto = X < 1280 && X2 > 0 && y < 720 && y2 > 0; short x0, y0, x1, y1; if (X > 1920 || X2 < -640) continue; if (quer[c->pg] < 1 + perto) quer[c->pg] = 1 + perto; if (!perto) continue; if ((v = onde[c->pg]) < 0) { cen_faltam++; continue; } vagas[v].usada = quadroN; if (nv >= 300) continue;
      x0 = (short)floorf(X * ESCX + .5f); x1 = (short)floorf(X2 * ESCX + .5f); y0 = (short)floorf(y * ESCY + .5f); y1 = (short)floorf(y2 * ESCY + .5f); if (x1 <= x0) x1 = x0 + 1; if (y1 <= y0) y1 = y0 + 1; vis_[nv].a = (VC){c->u, c->v, x0, y0, 0}; vis_[nv].b = (VC){c->u + c->w, c->v + c->h, x1, y1, 0};
      { int q; for (q = 0; q < npg; q++) if (pgs[q].pg == c->pg) break; if (q == npg) { if (npg == 64) continue; pgs[npg].pg = c->pg; pgs[npg].ini = -1; pgs[npg++].n = 0; } vis_[nv].prox = pgs[q].ini; pgs[q].ini = nv++; pgs[q].n++; } }
  }
  { int q; for (q = 0; q < npg; q++) { int v = onde[pgs[q].pg], e; VC *d; if (v < 0 || sceGuCheckList() > 280000) continue; sceGuClutLoad(32, cor_paleta(vagas[v].mem)); sceGuTexImage(0, LADO, LADO, LADO, vagas[v].mem + 1024); nTroca++; if (fase.p[pgs[q].pg].opaca && alfa > .99f) sceGuDisable(GU_BLEND); else sceGuEnable(GU_BLEND); d = sceGuGetMemory(2 * pgs[q].n * sizeof(VC)); for (e = pgs[q].ini, k = 0; e >= 0; e = vis_[e].prox) { d[k++] = vis_[e].a; d[k++] = vis_[e].b; } sceGuDrawArray(GU_SPRITES, GU_TEXTURE_16BIT | GU_VERTEX_16BIT | GU_TRANSFORM_2D, k, 0, d); nQuad += pgs[q].n; }
  } sceGuEnable(GU_BLEND); sceGuColor(0xffffffff); { extern void g_estado_perdido(void); g_estado_perdido(); }
}
extern int filme_carga(void); static int thread_carrega(SceSize a, void *b) { fpu_calma(); (void)a; (void)b; while (!fim) { int fez = 0; while (fr != fw) { rt_diz("%s", fila[fr & 7]); fr++; } guarda_passo(); fez |= som_carga(); fez |= filme_carga(); fez |= som_carga(); fez |= cen_carga(); if (!fez) sceKernelDelayThread(3000); } return 0; }
void carga_inicia(void) { carregador = sceKernelCreateThread("carrega", thread_carrega, 0x30, 0x8000, PSP_THREAD_ATTR_USER, 0); if (carregador < 0) js_fatal("carregador"); sceKernelStartThread(carregador, 0, 0); }
