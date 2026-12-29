#ifndef PSP_H_
#define PSP_H_
#include "../../motor/rt.h"
#include "../../motor/plat.h"
extern volatile int fim; extern volatile uint32_t quadroN; extern SceUID carregador; extern char pasta[256]; extern int nQuad, nTroca;
// A PSP interrompe o programa em contas invalidas (NaN, divisao por zero, numeros quase nulos). O jogo conta com elas, como no navegador: desligar em cada thread.
static inline uint32_t fpu_calma(void) { uint32_t a, n = 1u << 24; __asm__ volatile("cfc1 %0, $31\n\tctc1 %1, $31\n\tnop" : "=&r"(a) : "r"(n)); return a; }
void rastro(const char *s);
uint32_t us_agora(void); void arena_zera(void); void guarda_passo(void); void som_inicia(void); void carga_inicia(void); int som_carga(void); int cen_carga(void); void cen_inicia(void); void filme_inicia(void); void registra(const char *, ...); const char *cen_estado(void); void g_descarrega(void); extern void cor_esquece(const uint8_t *);
#endif
