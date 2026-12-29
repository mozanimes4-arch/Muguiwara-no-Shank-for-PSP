TARGET = ShankPSP
G = $(patsubst %.c,%.o,$(wildcard g_*.c))
OBJS = psp.o cenario.o som.o tela.o nucleo.o rt.o $(G)
CFLAGS = -O2 -fno-math-errno -fno-trapping-math -fsingle-precision-constant -G0 -Wall -Wno-misleading-indentation -Wno-unused-variable -Wno-unused-value -Wno-unused-function -Wno-parentheses -I. $(TESTE)
$(G): CFLAGS = -Os -fno-math-errno -fno-trapping-math -fsingle-precision-constant -G0 -w -I. $(TESTE)
LIBS = -ljpeg -lz -lpspgum -lpspgu -lpsppower -lpspaudio -lm
PSP_LARGE_MEMORY = 1
PSP_FW_VERSION = 500
BUILD_PRX = 1
EXTRA_TARGETS = EBOOT.PBP
PSP_EBOOT_TITLE = Shank
PSP_EBOOT_ICON = ICON0.PNG
PSP_EBOOT_PIC1 = PIC1.PNG
PSPSDK = $(shell psp-config --pspsdk-path)
include $(PSPSDK)/lib/build.mak
