// O que cada console fornece ao motor
#ifndef PLAT_H
#define PLAT_H
#include <stdint.h>
#include "nucleo.h"
typedef struct { float u, v; uint32_t cor; float x, y, z; } Vert;
enum { M_NORMAL, M_SOMA, M_MULTIPLICA, M_CLAREIA };
void g_quad(const uint8_t *tex, int tw, int th, float u, float v, float w, float h, const float m[6], uint32_t cor, int modo);   // tex NULL: cor lisa; m leva (0..w, 0..h) a tela
void g_tri(const Vert *v, int n, int modo);
void g_recorte(int x0, int y0, int x1, int y1); void g_brilho(float limiar, float forca); void g_video(const void *px, int w, int h, const float m[6], float larg, float alt); void g_mostra(void); void g_espera(void);
void g_cor_muda(void);   // o estado de cor (cor.c) mudou: escolher outra paleta
// cor aplicada as paletas
typedef struct { float k, s, m[3], cinza, esc[4]; int pinta; float pc[3]; } Cor; extern Cor cor_; const uint8_t *cor_paleta(const uint8_t *tex);
// cenario
int cen_abre(const char *fase); void cen_vista(float x, float y, float z, double t); void cen_grupo(int g, float alfa); int cen_grupos(int *n); void cen_solta(void); void cen_vagas(void); extern int cen_faltam;
// som e filmes
int som_toca(const char *n, float v, int laco); void som_pausa(int c, int p); void som_para(int c); int som_estado(int c, float v, int laco); void som_adianta(const char *n); float som_posicao(int c);
int filme_abre(const char *n); void filme_fecha(int v); void filme_pausa(int v, int p); int filme_estado(int v); int filme_quadro(int v, const void **px, int *w, int *h);
enum { C_CEN, C_FIG, C_HUD, C_EFE, C_N }; void crono(int parte, int liga); extern uint32_t crono_t[C_N];   // quanto cada parte do desenho gasta
unsigned p_botoes(float eixos[2]); int p_le_guardado(const char *k, char *b, int n); void p_guarda(const char *k, const char *s, int n); void p_espera_cenario(void); void p_limpa_tudo(void);
#endif
