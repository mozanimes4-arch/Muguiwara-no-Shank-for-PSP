// Lado da PSP: placa de video, ficheiros, comandos, gravacao e ciclo principal
#include <pspkernel.h>
#include <pspdisplay.h>
#include <pspctrl.h>
#include <pspgu.h>
#include <pspgum.h>
#include <psppower.h>
#include <malloc.h>
#include <stdlib.h>
#include <stdarg.h>
#include <stdio.h>
#include "psp.h"
PSP_MODULE_INFO("ShankPSP", 0, 1, 1); PSP_MAIN_THREAD_ATTR(THREAD_ATTR_USER | THREAD_ATTR_VFPU); PSP_HEAP_SIZE_KB(-1280); PSP_MAIN_THREAD_STACK_SIZE_KB(512);
#define NLISTA (96 * 1024)
static unsigned int __attribute__((aligned(64))) lista[2][NLISTA]; char pasta[256], pastaG[256]; int disco; volatile int fim; volatile uint32_t quadroN;
SceUID carregador = -1;
// ---------- memoria e ficheiros ----------
static uint8_t arena[131072] __attribute__((aligned(64))); static uint32_t arenaN; static int no_carregador(void) { return carregador >= 0 && sceKernelGetThreadId() == carregador; } static void poupa(void) { extern void g_espera(void); g_espera(); extern void anim_poupa(uint32_t), som_poupa(void), tela_poupa(void); anim_poupa(0); tela_poupa(); som_poupa(); }
void arena_zera(void) { arenaN = 0; }
void *plat_mem(size_t n) { if (no_carregador()) { void *p = arena + arenaN; n = (n + 63) & ~63u; if (arenaN + n > sizeof arena) return NULL; arenaN += n; return p; } { void *p = memalign(64, n ? n : 1); if (!p && carregador != sceKernelGetThreadId()) { poupa(); p = memalign(64, n ? n : 1); if (!p) registra("AVISO: faltou memoria para %d KB\n", (int)(n / 1024)); } return p; } }
void plat_solta(void *p) { if ((uint8_t *)p >= arena && (uint8_t *)p < arena + sizeof arena) return; free(p); }
void plat_sincroniza(const void *p, uint32_t n) { sceKernelDcacheWritebackRange(p, n); }
typedef struct { char nome[64]; SceUID fd; } Aberto; static Aberto abertos[2][5];
static int le_uma(Aberto *a, const char *nome, uint32_t pos, void *dst, uint32_t n) { char c[384]; if (a->fd < 0) { snprintf(c, sizeof c, "%s%s", pasta, nome); if (disco) { char *q; for (q = c + strlen(pasta); *q; q++) if (*q >= 'a' && *q <= 'z') *q -= 32; } a->fd = sceIoOpen(c, PSP_O_RDONLY, 0); if (a->fd < 0) return 0; } return sceIoLseek32(a->fd, pos, PSP_SEEK_SET) == (int)pos && sceIoRead(a->fd, dst, n) == (int)n; }
int plat_le(const char *nome, uint32_t pos, void *dst, uint32_t n) { static int vez[2]; int t = no_carregador(), i; Aberto *a = NULL; for (i = 0; i < 5; i++) if (!strcmp(abertos[t][i].nome, nome)) a = &abertos[t][i]; if (!a) { a = &abertos[t][vez[t]++ % 5]; if (a->nome[0] && a->fd >= 0) sceIoClose(a->fd); strncpy(a->nome, nome, 63); a->fd = -1; } if (le_uma(a, nome, pos, dst, n)) return 1; if (a->fd >= 0) sceIoClose(a->fd); a->fd = -1; return le_uma(a, nome, pos, dst, n); }
void rt_diz(const char *f, ...) { char b[2100], c[320]; int n; va_list v; SceUID d; va_start(v, f); n = vsnprintf(b, sizeof b, f, v); va_end(v); if (n > (int)sizeof b - 1) n = sizeof b - 1; snprintf(c, sizeof c, "%sregistro.txt", pastaG); d = sceIoOpen(c, PSP_O_WRONLY | PSP_O_CREAT | PSP_O_APPEND, 0777); if (d >= 0) { sceIoWrite(d, b, n); sceIoClose(d); } }
uint32_t us_agora(void) { return sceKernelGetSystemTimeLow(); } static uint64_t us0; float agora_ms(void) {
#ifdef TESTE
  return quadroN * (1000.f / 60.f);
#else
  return (float)(sceKernelGetSystemTimeWide() - us0) / 1000.f;
#endif
}
// ---------- desenho: junta os retangulos da mesma textura numa so ordem ----------
// os vertices vao direto para um bloco em memoria rapida, 4 por retangulo; a placa le por uma tabela de indices fixa
#define NVB 14000
static Vert *vb[2], *lote; static int nlote, usado, qualB, indexado; static uint16_t *idx; static const uint8_t *texA, *palA; static int twA, thA, modoA = -1, modoG = -1, corMudou; int nQuad, nTroca; static int aberta;
static void modo_gu(int m) { if (m == modoG) return; modoG = m; switch (m) { case M_SOMA: sceGuBlendFunc(GU_ADD, GU_FIX, GU_FIX, 0xffffff, 0xffffff); break; case M_MULTIPLICA: sceGuBlendFunc(GU_ADD, GU_DST_COLOR, GU_FIX, 0, 0); break; case M_CLAREIA: sceGuBlendFunc(GU_ADD, GU_DST_COLOR, GU_FIX, 0, 0xffffff); break; default: sceGuBlendFunc(GU_ADD, GU_FIX, GU_ONE_MINUS_SRC_ALPHA, 0xffffff, 0); } }
void g_descarrega(void) { if (!nlote) return; sceGuEnable(GU_BLEND); modo_gu(modoA); if (texA) { sceGuEnable(GU_TEXTURE_2D); sceGuTexMode(GU_PSM_T8, 0, 0, GU_TRUE); sceGuTexFunc(GU_TFX_MODULATE, GU_TCC_RGBA); sceGuTexFilter(GU_LINEAR, GU_LINEAR); sceGuClutLoad(32, palA); sceGuTexImage(0, twA, thA, twA, texA + 1024); nTroca++; } else sceGuDisable(GU_TEXTURE_2D);
  if (indexado) sceGuDrawArray(GU_TRIANGLES, GU_INDEX_16BIT | GU_TEXTURE_32BITF | GU_COLOR_8888 | GU_VERTEX_32BITF | GU_TRANSFORM_3D, nlote / 4 * 6, idx, lote); else sceGuDrawArray(GU_TRIANGLES, GU_TEXTURE_32BITF | GU_COLOR_8888 | GU_VERTEX_32BITF | GU_TRANSFORM_3D, nlote, 0, lote);
  usado += (nlote + 7) & ~7; lote = vb[qualB] + usado; nlote = 0; }
static int estado(const uint8_t *t, int w, int h, int modo, int ind, int n) { if (t != texA || modo != modoA || ind != indexado || (t && corMudou)) { const uint8_t *p = t ? cor_paleta(t) : NULL; if (t != texA || modo != modoA || ind != indexado || p != palA) { g_descarrega(); texA = t; palA = p; twA = w; thA = h; modoA = modo; indexado = ind; } } if (nlote + n > 4000) g_descarrega(); return usado + nlote + n <= NVB; }
void g_cor_muda(void) { corMudou = 1; } void g_estado_perdido(void) { modoG = -1; texA = NULL; modoA = -1; }
void g_quad(const uint8_t *t, int tw, int th, float u, float v, float w, float h, const float m[6], uint32_t c, int modo) {
  float x0 = m[2], y0 = m[5], ax = m[0] * w, ay = m[3] * w, bx = m[1] * h, by = m[4] * h, a, b; Vert *q; if (!aberta || !c) return;
  a = x0 + (ax < 0 ? ax : 0) + (bx < 0 ? bx : 0); b = x0 + (ax > 0 ? ax : 0) + (bx > 0 ? bx : 0); if (b < 0 || a > 480) return; a = y0 + (ay < 0 ? ay : 0) + (by < 0 ? by : 0); b = y0 + (ay > 0 ? ay : 0) + (by > 0 ? by : 0); if (b < 0 || a > 270) return;
  if (!estado(t, tw, th, modo, 1, 4)) return; q = lote + nlote; { float iu = 1.f / tw, iv = 1.f / th, u0 = u * iu, v0 = v * iv, u1 = (u + w) * iu, v1 = (v + h) * iv; q[0].u = u0; q[0].v = v0; q[0].cor = c; q[0].x = x0; q[0].y = y0; q[0].z = 0; q[1].u = u1; q[1].v = v0; q[1].cor = c; q[1].x = x0 + ax; q[1].y = y0 + ay; q[1].z = 0; q[2].u = u0; q[2].v = v1; q[2].cor = c; q[2].x = x0 + bx; q[2].y = y0 + by; q[2].z = 0; q[3].u = u1; q[3].v = v1; q[3].cor = c; q[3].x = x0 + ax + bx; q[3].y = y0 + ay + by; q[3].z = 0; } nlote += 4; nQuad++;
}
void g_tri(const Vert *v, int n, int modo) { if (!aberta || !estado(NULL, 1, 1, modo, 0, n)) return; memcpy(lote + nlote, v, n * sizeof(Vert)); nlote += n; }
void g_recorte(int a, int b, int c, int d) { if (!aberta) return; g_descarrega(); sceGuScissor(a, (b * 272 + 135) / 270, c, (d * 272 + 135) / 270); }
void g_video(const void *p, int w, int h, const float m[6], float larg, float alt) { int tw = w > 256 ? 512 : 256, th = h > 128 ? 256 : 128; Vert *v; static const uint8_t o[6] = {0, 1, 2, 2, 1, 3}; int i; if (!aberta) return; g_descarrega(); sceGuDisable(GU_BLEND); sceGuEnable(GU_TEXTURE_2D); sceGuTexMode(GU_PSM_8888, 0, 0, GU_FALSE); sceGuTexFunc(GU_TFX_REPLACE, GU_TCC_RGB); sceGuTexFilter(GU_LINEAR, GU_LINEAR); sceGuTexImage(0, tw, th, tw, p); v = sceGuGetMemory(6 * sizeof(Vert)); for (i = 0; i < 6; i++) { int k = o[i]; float X = k & 1 ? larg : 0, Y = k & 2 ? alt : 0; v[i].u = k & 1 ? (float)w / tw : 0; v[i].v = k & 2 ? (float)h / th : 0; v[i].cor = 0xffffffff; v[i].x = m[0] * X + m[1] * Y + m[2]; v[i].y = m[3] * X + m[4] * Y + m[5]; v[i].z = 0; } sceGuDrawArray(GU_TRIANGLES, GU_TEXTURE_32BITF | GU_COLOR_8888 | GU_VERTEX_32BITF | GU_TRANSFORM_3D, 6, 0, v); sceGuEnable(GU_BLEND); texA = NULL; modoA = -1; }
// brilho: a tela reduzida, menos o limiar, somada de novo (Tela.brilho do jogo web)
#define PAG (512 * 272 * 4)
#define VR1 (PAG * 3)
static int pagTela; typedef struct { short u, v, x, y, z; } VC;
static void copia(int alvo, int al, int aw, int ah, int fonte, int fl, int fw, int fh) { VC *q; sceGuDrawBufferList(GU_PSM_8888, (void *)alvo, al); sceGuScissor(0, 0, aw, ah); sceGuTexMode(GU_PSM_8888, 0, 0, GU_FALSE); sceGuTexImage(0, fl, fl > 256 ? 512 : fl == 256 ? 256 : 128, fl, (uint8_t *)0x04000000 + fonte); q = sceGuGetMemory(2 * sizeof(VC)); q[0] = (VC){0, 0, 0, 0, 0}; q[1] = (VC){fw, fh, aw, ah, 0}; sceGuDrawArray(GU_SPRITES, GU_TEXTURE_16BIT | GU_VERTEX_16BIT | GU_TRANSFORM_2D, 2, 0, q); }
void g_brilho(float lim, float forca) {
  int fb = pagTela * PAG, l = (int)(lim * 255), f = (int)(forca * 255); if (!aberta || f <= 0) return; if (f > 255) f = 255; g_descarrega(); sceGuDisable(GU_BLEND); sceGuEnable(GU_TEXTURE_2D); sceGuTexFunc(GU_TFX_REPLACE, GU_TCC_RGB); sceGuTexFilter(GU_LINEAR, GU_LINEAR); sceGuTexFlush();
  copia(VR1, 256, 240, 136, fb, 512, 480, 272); { VC *q; sceGuEnable(GU_BLEND); sceGuDisable(GU_TEXTURE_2D); sceGuBlendFunc(GU_REVERSE_SUBTRACT, GU_FIX, GU_FIX, 0xffffff, 0xffffff); sceGuColor(0xff000000 | l * 0x010101); q = sceGuGetMemory(2 * sizeof(VC)); q[0] = (VC){0, 0, 0, 0, 0}; q[1] = (VC){0, 0, 240, 136, 0}; sceGuDrawArray(GU_SPRITES, GU_TEXTURE_16BIT | GU_VERTEX_16BIT | GU_TRANSFORM_2D, 2, 0, q); sceGuDisable(GU_BLEND); sceGuEnable(GU_TEXTURE_2D); }
  sceGuTexFlush(); copia(VR1 + 256 * 136 * 4, 128, 120, 68, VR1, 256, 240, 136); sceGuTexFlush(); copia(VR1 + 256 * 136 * 4 + 128 * 68 * 4, 128, 60, 34, VR1 + 256 * 136 * 4, 128, 120, 68); sceGuTexFlush();
  sceGuEnable(GU_BLEND); sceGuBlendFunc(GU_ADD, GU_FIX, GU_FIX, f * 0x010101, 0xffffff); sceGuTexScale(1, 1); { int fonte = VR1 + 256 * 136 * 4 + 128 * 68 * 4; sceGuDrawBufferList(GU_PSM_8888, (void *)fb, 512); sceGuScissor(0, 0, 480, 272); sceGuTexImage(0, 128, 128, 128, (uint8_t *)0x04000000 + fonte); { VC *q = sceGuGetMemory(2 * sizeof(VC)); q[0] = (VC){0, 0, 0, 0, 0}; q[1] = (VC){60, 34, 480, 272, 0}; sceGuDrawArray(GU_SPRITES, GU_TEXTURE_16BIT | GU_VERTEX_16BIT | GU_TRANSFORM_2D, 2, 0, q); } }
  sceGuColor(0xffffffff); modoG = -1; texA = NULL; modoA = -1;
}
// ---------- quadro ----------
uint32_t cen_t0, cen_tDes, crono_t[C_N]; static uint32_t crono_i[C_N]; static int crono_n[C_N]; void crono(int p, int l) { if (l) { if (!crono_n[p]++) crono_i[p] = us_agora(); } else if (crono_n[p] > 0 && !--crono_n[p]) crono_t[p] += us_agora() - crono_i[p]; } static int usQuadro; // Processador e placa de video trabalham ao mesmo tempo: enquanto um prepara o quadro N, a outra pinta o N-1.
// Tres telas: uma a vista, uma pronta a espera do proximo varrimento e uma a ser pintada.
static int pend = -1, qualL; static unsigned ultV; static uint32_t usVideo;
static void abre_quadro(void) { extern void tela_quadro(void); sceGuStart(GU_SEND, lista[qualL]); aberta = 1; modoG = -1; texA = NULL; modoA = -1; nlote = usado = 0; qualB = qualL; lote = vb[qualB]; sceGuDrawBufferList(GU_PSM_8888, (void *)(pagTela * PAG), 512); sceGuEnable(GU_SCISSOR_TEST); sceGuScissor(0, 0, 480, 272); sceGuClearColor(0xff000000); sceGuClear(GU_COLOR_BUFFER_BIT); tela_quadro(); }
void g_espera(void) { if (pend >= 0) sceGeDrawSync(0); }   // antes de soltar memoria que a placa ainda possa ler
static void apresenta(void) { if (pend < 0) return; sceGeDrawSync(0); if (sceDisplayGetVcount() == ultV) sceDisplayWaitVblankStart(); sceDisplaySetFrameBuf((void *)(0x44000000 + pend * PAG), 512, PSP_DISPLAY_PIXEL_FORMAT_8888, PSP_DISPLAY_SETBUF_NEXTFRAME); ultV = sceDisplayGetVcount(); pend = -1; }
static void fecha_lista(void) { g_descarrega(); aberta = 0; sceGuFinish(); sceKernelDcacheWritebackRange(vb[qualB], (usado + 8) * sizeof(Vert)); }
static void envia(void) { uint32_t t = us_agora(); g_espera(); usVideo += us_agora() - t; apresenta(); sceGuSendList(GU_TAIL, lista[qualL], NULL); pend = pagTela; pagTela = (pagTela + 1) % 3; qualL ^= 1; quadroN++; corMudou = 0; { extern void tela_fim_quadro(void); tela_fim_quadro(); } }
static void fecha_quadro(void) { fecha_lista(); envia(); apresenta(); }
void g_mostra(void) { if (!aberta) return; fecha_quadro(); abre_quadro(); }
static void prepara_video(void) {
  sceGuInit(); sceGuStart(GU_DIRECT, lista[0]); sceGuDrawBuffer(GU_PSM_8888, (void *)0, 512); sceGuDispBuffer(480, 272, (void *)(512 * 272 * 4), 512); sceGuOffset(2048 - 240, 2048 - 136); sceGuViewport(2048, 2048, 480, 272); sceGuDepthRange(65535, 0); sceGuScissor(0, 0, 480, 272); sceGuEnable(GU_SCISSOR_TEST); sceGuDisable(GU_DEPTH_TEST); sceGuDepthMask(GU_TRUE); sceGuDisable(GU_CULL_FACE); sceGuEnable(GU_TEXTURE_2D); sceGuEnable(GU_BLEND); sceGuClutMode(GU_PSM_8888, 0, 0xff, 0); sceGuTexWrap(GU_CLAMP, GU_CLAMP);
  sceGumMatrixMode(GU_PROJECTION); sceGumLoadIdentity(); sceGumOrtho(0, 480, 270, 0, -1, 1); sceGumMatrixMode(GU_VIEW); sceGumLoadIdentity(); sceGumMatrixMode(GU_MODEL); sceGumLoadIdentity(); sceGumUpdateMatrix(); sceGuClear(GU_COLOR_BUFFER_BIT); sceGuFinish(); sceGuSync(0, 0); sceDisplayWaitVblankStart(); sceGuDisplay(GU_TRUE); vb[0] = memalign(64, NVB * sizeof(Vert)); vb[1] = memalign(64, NVB * sizeof(Vert)); idx = memalign(64, 1000 * 12); { int k; for (k = 0; k < 1000; k++) { idx[6 * k] = 4 * k; idx[6 * k + 1] = 4 * k + 1; idx[6 * k + 2] = 4 * k + 2; idx[6 * k + 3] = 4 * k + 2; idx[6 * k + 4] = 4 * k + 1; idx[6 * k + 5] = 4 * k + 3; } sceKernelDcacheWritebackRange(idx, 12000); }
}
// ---------- comandos ----------
#ifdef TESTE   // teste.txt: "b quadros botoes" grava comandos; "j texto" chama a funcao de teste do jogo
static char rot[131072], *ro = rot; static int rotN; static unsigned rotB; int rapido;
static unsigned roteiro(void) { if (rotN > 0) { rotN--; return rotB; } for (;;) { char *l = ro; int a; if (!*l) { static int f; if (!f++) { registra("FIM DA PROVA\n"); rapido = 0; } return 0; } while (*ro && *ro != '\n') ro++; if (*ro) *ro++ = 0; if (*l == 'g') { extern int16_t *som_gr; extern volatile int som_grN; if (l[2] == '1') { som_grN = 0; som_gr = malloc(44100 * 6 * 4 + 4096); } else if (som_gr) { char q[320]; SceUID d; snprintf(q, sizeof q, "%ssom.raw", pasta); d = sceIoOpen(q, PSP_O_WRONLY | PSP_O_CREAT | PSP_O_TRUNC, 0777); sceIoWrite(d, som_gr, som_grN * 2); sceIoClose(d); free(som_gr); som_gr = NULL; } continue; } if (*l == 'p') { static int nf; apresenta(); registra("FOTO %d\n", nf++); sceKernelDelayThread(1300000); continue; } if (*l == 'r') { rapido = l[2] == '1'; continue; } if (*l == 'j') { V v = str_c(l + 2); extern V tela_testeF; chamav(tela_testeF, UNDEF, 1, &v); continue; } if (sscanf(l, "b %d %x", &a, &rotB) == 2) { rotN = a - 1; return rotB; } } }
#endif
unsigned p_botoes(float e[2]) {
  static unsigned antes; static int combo, gran; SceCtrlData c; unsigned b, r = 0; sceCtrlPeekBufferPositive(&c, 1); b = c.Buttons;
#ifdef TESTE
  b = roteiro(); c.Lx = c.Ly = 128;
#endif
  e[0] = (c.Lx - 128) / 127.f; e[1] = (c.Ly - 128) / 127.f; if (fabsf(e[0]) < .35f) e[0] = 0; if (fabsf(e[1]) < .35f) e[1] = 0;
  // SELECT sozinho (ao soltar) e granada; com triangulo ou quadrado troca a arma
  if (gran > 0) { gran--; r |= 1 << 6; } if (b & PSP_CTRL_SELECT) { if (b & (PSP_CTRL_TRIANGLE | PSP_CTRL_SQUARE)) combo = 1; if (b & PSP_CTRL_TRIANGLE) r |= 1 << 10; if (b & PSP_CTRL_SQUARE) r |= 1 << 11; } else { if ((antes & PSP_CTRL_SELECT) && !combo) gran = 4; if (!(b & (PSP_CTRL_TRIANGLE | PSP_CTRL_SQUARE))) combo = 0; if (!combo) { if (b & PSP_CTRL_SQUARE) r |= 1 << 2; if (b & PSP_CTRL_TRIANGLE) r |= 1 << 3; } }
  if (b & PSP_CTRL_CROSS) r |= 1; if (b & PSP_CTRL_CIRCLE) r |= 2; if (b & PSP_CTRL_LTRIGGER) r |= 1 << 4; if (b & PSP_CTRL_RTRIGGER) r |= 1 << 5; if (b & PSP_CTRL_START) r |= 1 << 9; if (b & PSP_CTRL_UP) r |= 1 << 12; if (b & PSP_CTRL_DOWN) r |= 1 << 13; if (b & PSP_CTRL_LEFT) r |= 1 << 14; if (b & PSP_CTRL_RIGHT) r |= 1 << 15; antes = b; return r;
}
// ---------- progresso: o carregador escreve, para o jogo nao parar ----------
int p_le_guardado(const char *k, char *b, int n) { char c[340]; SceUID d; int r; snprintf(c, sizeof c, "%sprogresso_%s.txt", pastaG, k); d = sceIoOpen(c, PSP_O_RDONLY, 0); if (d < 0) { snprintf(c, sizeof c, "%sprogresso_%s.novo", pastaG, k); d = sceIoOpen(c, PSP_O_RDONLY, 0); } if (d < 0 && disco) { static const char *const o[2] = {"ef0:", "ms0:"}; int i; for (i = 0; i < 2 && d < 0; i++) { snprintf(c, sizeof c, "%s/PSP/GAME/SHANK/progresso_%s.txt", o[i], k); d = sceIoOpen(c, PSP_O_RDONLY, 0); } } if (d < 0) return -1; r = sceIoRead(d, b, n); sceIoClose(d); return r; }
static struct { char k[24]; char *s; int n; volatile int cheio; } gv[4]; void p_guarda(const char *k, const char *s, int n) { int i; for (i = 0; i < 4 && gv[i].cheio && strcmp(gv[i].k, k); i++); if (i == 4) return; while (gv[i].cheio == 2) sceKernelDelayThread(1000); gv[i].cheio = 0; free(gv[i].s); gv[i].s = malloc(n + 1); if (!gv[i].s) return; memcpy(gv[i].s, s, n); gv[i].n = n; strncpy(gv[i].k, k, 23); gv[i].cheio = 1; }
void guarda_passo(void) { int i; for (i = 0; i < 4; i++) if (gv[i].cheio == 1) { char a[340], b[340]; SceUID d; gv[i].cheio = 2; snprintf(a, sizeof a, "%sprogresso_%s.novo", pastaG, gv[i].k); snprintf(b, sizeof b, "%sprogresso_%s.txt", pastaG, gv[i].k); d = sceIoOpen(a, PSP_O_WRONLY | PSP_O_CREAT | PSP_O_TRUNC, 0777); if (d >= 0) { int ok = sceIoWrite(d, gv[i].s, gv[i].n) == gv[i].n; sceIoClose(d); if (ok) { sceIoRemove(b); sceIoRename(a, b); } } gv[i].cheio = 0; } }
// ---------- principal ----------
static void aviso(const char *t); void js_fatal(const char *m) { static int ja; rt_diz("PAROU: %s\n", m); if (!ja++ && vb[0] && atV) { int i; char b[120]; snprintf(b, sizeof b, "Parou: %s", m); for (i = 0; i < 480; i++) aviso(b); } sceKernelDelayThread(500000); sceKernelExitGame(); for (;;) sceKernelDelayThread(1000000); }
static int sai(int a, int b, void *c) { (void)a; (void)b; (void)c; fim = 1; sceKernelDelayThread(150000); sceKernelExitGame(); return 0; } static int thread_sai(SceSize a, void *b) { (void)a; (void)b; sceKernelRegisterExitCallback(sceKernelCreateCallback("sai", sai, NULL)); sceKernelSleepThreadCB(); return 0; }
#ifdef TESTE
#define TEMPO_REG 2500000
#else
#define TEMPO_REG 10000000
#endif
#define CR(p) (int)(crono_t[p] / qL / 1000), (int)(crono_t[p] / qL / 100 % 10)
static int thread_vigia(SceSize a, void *b) { fpu_calma(); uint32_t q = 0; int n = 0; (void)a; (void)b; while (!fim) { sceKernelDelayThread(1000000); if (q == quadroN) { if (++n == 6 || n == 7) rt_diz("PARADO ha %d s, em %s\n", n, js_onde); } else n = 0; q = quadroN; } return 0; }
extern void jogo_inicia(void); extern int tela_inicia(void), tela_limpeza; extern void tela_fracos(void); extern V *tela_raizes(int *), tela_inicioF; V N_texto(int, const V *);
static void aviso(const char *t) { V a[8]; abre_quadro(); a[0] = str_c("B"); a[1] = str_c(t); a[2] = N(240); a[3] = N(125); a[4] = N(12); a[5] = str_c("#fff"); a[6] = N(.5f); a[7] = N(0); N_texto(8, a); fecha_quadro(); }
int kbLivre; static void falta_memoria(void) {   // sem a memoria extra o jogo nao cabe: explicar em vez de desligar
  static const char *const L[] = {"Falta mem\363ria", "O firmware n\343o deu a mem\363ria extra ao jogo.", "Ligue a mem\363ria alta (High Memory / Extra RAM)", "nas defini\347\365es do firmware, desligue o ISO cache", "e abra de novo. Ou use a vers\343o em pasta.", "", "Not enough memory: enable High Memory / Extra RAM", "in your firmware settings, or use the folder version."}; int i; rt_diz("PAROU: so %d KB de memoria\n", kbLivre);
  while (!fim) { abre_quadro(); for (i = 0; i < 8; i++) { V a[8]; a[0] = str_c(i ? "T" : "B"); a[1] = str_c(L[i]); a[2] = N(240); a[3] = N(40 + 24 * i); a[4] = N(i ? 12 : 20); a[5] = str_c(i ? "#fff" : "#f51111"); a[6] = N(.5f); a[7] = N(0); N_texto(8, a); } fecha_quadro(); } sceKernelExitGame(); }
static uint32_t livre(void) { struct mallinfo m = mallinfo(); return m.fordblks; }
void rastro(const char *s) { if (quadroN < 4) rt_diz("  quadro %d: %s\n", (int)quadroN, s); }   // so nos primeiros quadros: mostra onde parou
int main(int argc, char **argv) {
  uint32_t fpu0 = fpu_calma();
  int i, ngc = 0, gcMs = 0; char *p; uint32_t tL, qL = 0, tJ = 0, tD = 0, pior = 0; const char *erroA = ""; (void)usQuadro;
  if (argc > 0 && argv[0]) { strncpy(pasta, argv[0], sizeof pasta - 1); if ((p = strrchr(pasta, '/'))) p[1] = 0; else pasta[0] = 0; }
  strcpy(pastaG, pasta); if (!strncmp(pasta, "disc0:", 6) || !strncmp(pasta, "umd0:", 5)) { static const char *const o[2] = {"ef0:", "ms0:"}; disco = 1; strcpy(pasta, "disc0:/PSP_GAME/USRDIR/"); for (i = 0; i < 2; i++) { char c[64]; SceUID d; snprintf(c, sizeof c, "%s/PSP", o[i]); sceIoMkdir(c, 0777); strcat(c, "/SHANK_ISO"); sceIoMkdir(c, 0777); snprintf(pastaG, sizeof pastaG, "%s/", c); strcat(c, "/registro.txt"); d = sceIoOpen(c, PSP_O_WRONLY | PSP_O_CREAT | PSP_O_APPEND, 0777); if (d >= 0) { sceIoClose(d); break; } } }   // em ISO: le do disco, grava em PSP/SHANK_ISO
  for (i = 0; i < 10; i++) abertos[i / 5][i % 5].fd = -1; us0 = sceKernelGetSystemTimeWide(); scePowerSetClockFrequency(333, 333, 166); i = sceKernelCreateThread("sai", thread_sai, 0x11, 0xFA0, 0, 0); if (i >= 0) sceKernelStartThread(i, 0, 0);
  sceCtrlSetSamplingCycle(0); sceCtrlSetSamplingMode(PSP_CTRL_MODE_ANALOG); prepara_video(); { void *t[200]; int n = 0; extern int kbLivre; while (n < 200 && (t[n] = malloc(262144))) n++; for (i = 0; i < n; i++) free(t[i]); kbLivre = n * 256; rt_diz("\n--- Shank PSP 5 ---\nmemoria livre: %d KB, fpu %08x\n", n * 256, (unsigned)fpu0); }
  filme_inicia(); rt_inicia(); rt_fracos = tela_fracos; sorte_s = us_agora() | 1; if (!tela_inicia()) js_fatal("falta dados/imagens.pak"); if (kbLivre < 42000) falta_memoria();
#ifdef TESTE
  { char q[320]; SceUID d; snprintf(q, sizeof q, "%steste.txt", pasta); d = sceIoOpen(q, PSP_O_RDONLY, 0); if (d >= 0) { sceIoRead(d, rot, sizeof rot - 1); sceIoClose(d); } sorte_s = 12345; }
#endif
  js_try = 0; if (setjmp(js_buf[js_try++])) { V m = obj_le(js_erro, atomo_c("message")); rt_diz("ERRO ao arrancar: %s\n", TAG(m) == T_STR ? STR(m)->s : "?"); js_fatal("arranque"); }
  cen_inicia(); som_inicia(); carga_inicia(); tL = us_agora(); jogo_inicia(); js_try = 0; { int n; V *r = tela_raizes(&n); mem_limpa(1, r, n); } rt_diz("arranque: %d ms, objetos %d KB, livre %d KB\n", (int)((us_agora() - tL) / 1000), (int)(mem_viva / 1024), (int)(livre() / 1024)); (void)aviso;
  i = sceKernelCreateThread("vigia", thread_vigia, 0x10, 0x4000, PSP_THREAD_ATTR_USER, 0); if (i >= 0) sceKernelStartThread(i, 0, 0); tL = us_agora(); while (!fim) {
    uint32_t t0 = us_agora(), t1, usCpu, usLimpa; rastro("abre"); abre_quadro(); rastro("jogo"); js_try = 0; if (!setjmp(js_buf[js_try++])) chamav(tela_inicioF, UNDEF, 0, NULL); else { V m = obj_le(js_erro, atomo_c("message")); const char *s = TAG(m) == T_STR ? STR(m)->s : "?"; if (strncmp(erroA, s, 40)) { static char ea[80]; strncpy(ea, s, 79); erroA = ea; rt_diz("ERRO: %s\n", s); } }
    js_try = 0; t1 = us_agora(); rastro("desenha"); tJ += t1 - t0; if (cen_t0) { cen_tDes += t1 - cen_t0; cen_t0 = 0; } { extern int cen_ultimas; extern void cen_conta(void); cen_conta(); cen_ultimas = cen_faltam; } fecha_lista();
    { uint32_t t2 = us_agora(); usCpu = t2 - t0; } rastro("mostra");
#ifdef TESTE
    if (rapido) { { int n; V *r = tela_raizes(&n); if (tela_limpeza || mem_nova > 220000) { uint32_t g = us_agora(); int tudo = tela_limpeza; tela_limpeza = 0; if (tudo) g_espera(); mem_limpa(tudo, r, n); g = us_agora() - g; if (tudo) { mem_limpa(1, r, n); rt_diz("limpeza: %d ms, objetos %d KB, livre %d KB\n", (int)(g / 1000), (int)(mem_viva / 1024), (int)(livre() / 1024)); } else { ngc++; if ((int)g > gcMs) gcMs = g; } } } extern void tela_fim_quadro(void); quadroN++; qL++; corMudou = 0; tela_fim_quadro(); if (us_agora() - tL > 60000000) goto relata; continue; }
#endif
    envia(); qL++; tD = usVideo; scePowerTick(0); rastro("limpa"); usLimpa = us_agora();
    { int n; V *r = tela_raizes(&n); if (tela_limpeza || mem_nova > 220000) { uint32_t g = us_agora(); int tudo = tela_limpeza; tela_limpeza = 0; if (tudo) g_espera(); mem_limpa(tudo, r, n); g = us_agora() - g; if (tudo) { mem_limpa(1, r, n); rt_diz("limpeza: %d ms, objetos %d KB, livre %d KB\n", (int)(g / 1000), (int)(mem_viva / 1024), (int)(livre() / 1024)); } else { ngc++; if ((int)g > gcMs) gcMs = g; } } }
    usLimpa = us_agora() - usLimpa; if (usCpu + usLimpa > pior) pior = usCpu + usLimpa;
    if (us_agora() - tL > TEMPO_REG) { relata:; uint32_t d = us_agora() - tL; int fps = (int)(qL * 10000000ull / d); registra("%d.%d fps | jogo %d.%d ms (desenho %d.%d: cenario %d.%d figuras %d.%d barras %d.%d efeitos %d.%d), video %d.%d ms, pior %d ms | limpezas %d (%d.%d ms) | figuras %d trocas %d | %s\n", fps / 10, fps % 10, (int)(tJ / qL / 1000), (int)(tJ / qL / 100 % 10), (int)(cen_tDes / qL / 1000), (int)(cen_tDes / qL / 100 % 10), CR(0), CR(1), CR(2), CR(3), (int)(tD / qL / 1000), (int)(tD / qL / 100 % 10), (int)(pior / 1000), ngc, gcMs / 1000, gcMs / 100 % 10, nQuad / (int)qL, nTroca / (int)qL, cen_estado()); tL = us_agora(); qL = tJ = tD = pior = usVideo = 0; { extern void perfil_diz(void) __attribute__((weak)); if (perfil_diz) perfil_diz(); } cen_tDes = 0; memset(crono_t, 0, sizeof crono_t); memset(crono_n, 0, sizeof crono_n); ngc = gcMs = nQuad = nTroca = 0; }
  }
  sceKernelExitGame(); return 0;
}
