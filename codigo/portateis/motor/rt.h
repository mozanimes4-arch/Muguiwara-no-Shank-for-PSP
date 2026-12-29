// Base para a logica traduzida por js2c.js: valores, objetos, listas, textos, mapas e memoria.
#ifndef RT_H
#define RT_H
#include <stdint.h>
#include <stddef.h>
#include <math.h>
#include <setjmp.h>
#include <string.h>
typedef uint64_t V;   // 32 bits de cima: tipo; de baixo: numero, verdadeiro/falso ou endereco
enum { T_NUM, T_UNDEF, T_NULO, T_BOOL, T_PTR0, T_STR = 4, T_OBJ, T_ARR, T_FN, T_MAPA, T_RE, T_GET };
enum { K_STR = T_STR, K_OBJ, K_ARR, K_FN, K_MAPA, K_RE, K_CAIXA };
#define TAG(v) ((uint32_t)((v) >> 32))
#define MK(t, p) (((V)(uint32_t)(t) << 32) | (uint32_t)(p))
#define PTR(v) ((void *)(uintptr_t)(uint32_t)(v))
#define UNDEF MK(T_UNDEF, 0)
#define NULO MK(T_NULO, 0)
#define PVF(f) MK(T_FN, (uintptr_t)(f))
#define PV(c) MK(T_CXA, (uintptr_t)(c))
#define T_CXA 11
typedef struct Hd { uint8_t k, g, f, z; struct Hd *prox; } Hd;   // g: 0 novo, 1 antigo, 2 fixo; f: ja esta na lista dos antigos alterados
#define FIXO(k) {k, 2, 0, 0, NULL}
typedef struct { Hd h; uint32_t n, hs; int at; char s[]; } Str;
typedef struct { Hd h; uint16_t n, cap; V *v; uint16_t *k, *ix; } Obj;
typedef struct { Hd h; int n, cap; V *v; } Arr;
typedef struct Fn Fn;
typedef struct { V (*f)(Fn *, V, int, const V *); const char *nome; } FnInfo;
struct Fn { Hd h; const FnInfo *i; int n; V c[]; };
typedef struct { Hd h; V v; } Caixa;
typedef struct { Hd h; int n, vivos, cap, tix; V *k, *v; int32_t *ix; } Mapa;   // Set: v == NULL
typedef struct { uint16_t i, lin; } Ic;
#define IC(l) ({ static Ic ic_ = {0, l}; &ic_; })
static inline V N(float f) { union { float f; uint32_t u; } x; x.f = f; return (V)x.u; }
static inline float NF(V v) { union { float f; uint32_t u; } x; x.u = (uint32_t)v; return x.f; }
static inline V B(int b) { return MK(T_BOOL, b != 0); }
extern V *atV; extern int js_try; extern jmp_buf js_buf[8]; extern V js_erro; extern const char *js_onde;
#define KS(i) atV[i]
#define STR(v) ((Str *)PTR(v))
#define OBJ(v) ((Obj *)PTR(v))
#define ARR(v) ((Arr *)PTR(v))
#define ARRN(q_) (ARR(q_)->n)
#define ARRV(q_) (ARR(q_)->v)
float tn_(V); int tb_(V); V getp_(V, int, Ic *); int igual_(V, V);
static inline float tn(V v) { return TAG(v) == T_NUM ? NF(v) : tn_(v); }
static inline int nb(float f) { return f == f && f != 0; }
static inline int tb(V v) { uint32_t t = TAG(v); return t == T_BOOL ? (int)(uint32_t)v : t == T_NUM ? nb(NF(v)) : tb_(v); }
static inline int nulo(V v) { uint32_t t = TAG(v); return t == T_UNDEF || t == T_NULO; }
static inline int ti(float f) { return f > -2147483000.f && f < 2147483000.f ? (int)f : f == f && isfinite(f) ? (int)(uint32_t)(int64_t)f : 0; }
static inline V getp(V o, int a, Ic *ic) { if (TAG(o) == T_OBJ) { Obj *p = OBJ(o); if (ic->i < p->n && p->k[ic->i] == a) { V v = p->v[ic->i]; if (TAG(v) != T_GET) return v; } } return getp_(o, a, ic); }
static inline int igual_s(V a, V b) { return a == b || (TAG(a) != T_OBJ && igual_(a, b)); }
static inline int igual_n(V a, float b) { return TAG(a) == T_NUM ? NF(a) == b : igual_(a, N(b)); }
static inline int igual(V a, V b) { return TAG(a) == T_NUM && TAG(b) == T_NUM ? NF(a) == NF(b) : a == b || igual_(a, b); }
void setp(V o, int a, V v, Ic *ic); V getn(V o, float i, int lin); V geti(V o, V k, int lin); void seti_(V o, V k, V v, int lin); float compr(V o, Ic *ic);
#define SETI4(o, k, v, l) seti_(o, k, v, l)
#define SETI3(o, k, v) seti_(o, k, v, 0)
#define SETIX(a, b, c, d, n, ...) n
#define seti(...) SETIX(__VA_ARGS__, SETI4, SETI3)(__VA_ARGS__)
int cmp_lt(V, V), cmp_gt(V, V), cmp_le(V, V), cmp_ge(V, V); V soma(V, V); V texto(V); V cola(int, const V *); V tipode(V); int tem(V o, V k); int apaga(V o, V k); int instancia(V, const char *);
V obj_novo(int); V obj_de(int, const uint16_t *, const V *); void obj_junta(V, V); void obj_getter(V, int, V); V obj_le(V, int); void obj_poe(V, int, V);
V arr_novo(int); V arr_de(int, const V *); void arr_poe(V, V); void arr_junta(V, V); V arr_resto(V, int); V arr_push(V, V, int); V iteravel(V); V chaves_de(V);
V fecha(const FnInfo *, int, const V *); Caixa *caixa(V); V cxset(Caixa *, V); V chamav(V f, V este, int, const V *); V chamam(V o, int a, int, const V *, Ic *);
V str_n(const char *, int); V str_c(const char *); int atomo(V s); int atomo_c(const char *); V regex_novo(const char *, const char *); int regex_casa(V re, V s);
V novo_Map(int, const V *), novo_Set(int, const V *), novo_RegExp(int, const V *); V mapa_le(V, V); void mapa_poe(V, V, V); int mapa_tem(V, V);
__attribute__((noreturn)) void js_lanca(V); __attribute__((noreturn)) void js_falha(int lin, const char *fmt, ...); __attribute__((noreturn)) void js_fatal(const char *);
float sorte(void); extern uint32_t sorte_s; float agora_ms(void); float resto(float, float); float leint(V, float); float lefloat(V);
static inline float sinal(float x) { return x > 0 ? 1.f : x < 0 ? -1.f : x; }
static inline float chao_(float x) { if (!(fabsf(x) < 8388608.f)) return x; { int i = (int)x; float f = (float)i; return f > x ? f - 1 : f; } }
static inline float teto_(float x) { return -chao_(-x); }
static inline float arred(float x) { return chao_(x + .5f); }
static inline float maxf(float a, float b) { return a > b ? a : b; }
static inline float minf(float a, float b) { return a < b ? a : b; }
static inline float hip(float a, float b) { return sqrtf(a * a + b * b); }
float mat_max(int, const V *), mat_min(int, const V *), mat_hypot(int, const V *);
V Object_assign(int, const V *), Object_keys(int, const V *), Object_values(int, const V *), Object_entries(int, const V *), Object_fromEntries(int, const V *), Object_create(int, const V *), Array_from(int, const V *), JSON_stringify(int, const V *), JSON_parse(int, const V *), Promise_all(int, const V *), console_warn(int, const V *), console_error(int, const V *), console_log(int, const V *);
int Array_isArray(int, const V *); extern Fn FO_Boolean, FO_String, FO_Number;
#define F_Boolean PVF(&FO_Boolean)
#define F_String PVF(&FO_String)
#define F_Number PVF(&FO_Number)
extern void (*rt_fracos)(void);   // depois de marcar e antes de soltar
// memoria: chamar so entre quadros, quando nenhuma funcao do jogo esta a meio
extern uint32_t mem_nova, mem_viva; void rt_inicia(void); void mem_limpa(int tudo, V *raizes, int n); void rt_diz(const char *, ...); extern V *rt_raizes[8]; extern int rt_nraizes;
#endif
