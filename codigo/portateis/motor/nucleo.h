// Nucleo do Shank portatil: dados, fisica e desenho sem nada de especifico da PSP.
#ifndef NUCLEO_H
#define NUCLEO_H
#include <stdint.h>
#include <stddef.h>
typedef struct { char m[4]; uint16_t versao, lado, ng, np; uint32_t nc; float larg, alto, dx, dy; uint32_t ini; } CabFase;
typedef struct { float lw, lh, p, x0, topo, gx, gy, periodo, vel, z; uint8_t frente, ceu; uint16_t n; uint32_t ini, qtd; } Grupo;
typedef struct { uint32_t x, y; uint16_t w, h, pg, u, v, z; } Pedaco;
typedef struct { uint32_t pos, comp, aberto; uint8_t opaca, r; uint16_t lado; } Pagina;
typedef struct { CabFase cab; Grupo *g; Pedaco *c; Pagina *p; void *mem; } Fase;
typedef struct { float x1, y1, x2, y2; int tag; } Seg;
typedef struct { float x, a, b; int nc, s; } Parede;
typedef struct { Seg *chao, *teto; Parede *pd, *pe; int nchao, nteto, npd, npe; float (*spawn)[2]; int nspawn; void *mem; } Fisica;

typedef struct { uint16_t p, u, v, w, h, z; float m[6]; } Quad;
typedef struct { uint32_t h, ini; uint16_t n, z; } Simbolo;
typedef struct { uint16_t w, h; uint32_t comp, aberto; } TexInfo;
typedef struct { char nome[64]; Simbolo *s; TexInfo *t; Quad *q; uint8_t *tex[16]; int ns, npg; void *meta; } Fonte;
typedef struct { int16_t m[4], t[2]; uint16_t s, f; } Parte;
typedef struct { uint32_t ini; uint16_t n, z; } Quadro;
typedef struct { uint32_t h; char nome[64]; float fps; uint16_t nf, ns; uint32_t nk; } CabAnim;
typedef struct Anim { CabAnim *c; uint32_t *s; Quadro *f; uint8_t *k; Parte *p; void *mem; const uint8_t *z; uint32_t comp, aberto, uso; struct Anim *ant, *seg; } Anim;   // s, f, k e p so existem enquanto a animacao esta aberta
typedef struct { char nome[64]; Anim *a; int n; void *mem, *meta; } Folha; int anim_garante(Anim *a); void anim_poupa(uint32_t teto); extern uint32_t anim_mem;
typedef struct { uint32_t h; int16_t tipo, i; int32_t j; } Entrada;   // tipo 1: peca da fonte i; 2: animacao j da folha i
typedef struct { int tam; Entrada *e; } Tabela;

// a plataforma fornece: ler um trecho de ficheiro e memoria alinhada a 64 bytes
int plat_le(const char *nome, uint32_t pos, void *dst, uint32_t n);
void *plat_mem(size_t n); void plat_solta(void *p); void plat_sincroniza(const void *p, uint32_t n);

uint32_t hash_nome(const char *s);
int abre(uint8_t *dst, uint32_t n, const uint8_t *src, uint32_t comp);
int fase_abre(Fase *f, const char *nome); void fase_fecha(Fase *f);
int fisica_abre(Fisica *f, const char *nome); void fisica_fecha(Fisica *f);
int fonte_abre(Fonte *f, const char *pak, const char *nome);
int folha_abre(Folha *f, const char *pak, const char *nome);
void tabela_faz(Tabela *t, Fonte **fo, int nf, Folha **fa, const uint8_t *entra, int na);   // entra[i]: as animacoes da folha i contam como aninhadas
const Anim *anim_acha(Folha **f, int n, const char *nome);
float anim_dura(const Anim *a);
typedef void (*PintaPeca)(const Fonte *f, const Quad *q, const float m[6], float alfa);
typedef int (*Gancho)(uint32_t h, const float m[6]);   // devolve 1 se tratou a peca (so no primeiro nivel)
void anim_pinta(const Tabela *t, Fonte **fo, Folha **fa, const Anim *a, int quadro, const float m[6], PintaPeca pinta, Gancho gancho, int fundo);
int anim_peca(const Anim *a, int quadro, uint32_t h, float m[6]); void fonte_fecha(Fonte *f); void folha_fecha(Folha *f);
int tab_acha2(const Tabela *t, uint32_t h, const Entrada **peca, const Entrada **anim);
const Entrada *tab_acha(const Tabela *t, uint32_t h, int tipo); void mat_mul(float o[6], const float p[6], const float q[6]);
void lente(const Fase *f, const Grupo *g, float vx, float vy, float z, float *sx, float *sy, float *l, float *b);
#endif
