# PokéBank 3DS client.
# Copyright (C) 2026 the PokéBank contributors.
# SPDX-License-Identifier: GPL-3.0-or-later
#
#   export DEVKITPRO=/opt/devkitpro
#   export DEVKITARM=$DEVKITPRO/devkitARM
#   make

ifeq ($(strip $(DEVKITPRO)),)
$(error "Please set DEVKITPRO in your environment. export DEVKITPRO=<path to>devkitPro")
endif
ifeq ($(strip $(DEVKITARM)),)
$(error "Please set DEVKITARM in your environment. export DEVKITARM=<path to>devkitARM")
endif

TARGET := pokebank
BUILD := build
SOURCES := source
INCLUDES := include third_party
APP_TITLE := PokéBank
APP_DESCRIPTION := LAN client for a self-hosted Pokemon bank
APP_AUTHOR := PokeBank
ICON := assets/icon.png

include $(DEVKITARM)/3ds_rules

ARCH := -march=armv6k -mtune=mpcore -mfloat-abi=hard -mtp=soft
CFLAGS := -g -Wall -O2 -mword-relocations -ffunction-sections -fno-strict-aliasing \
	-Wno-unused-function $(ARCH) -D__3DS__ -MMD -MP
CFLAGS += $(foreach dir,$(INCLUDES),-I$(CURDIR)/$(dir)) -I$(CTRULIB)/include
LDFLAGS := -specs=3dsx.specs -g $(ARCH) -Wl,-Map,$(TARGET).map
LIBS := -lcitro2d -lcitro3d -lctru -lm
LIBPATHS := -L$(CTRULIB)/lib

CFILES := $(foreach dir,$(SOURCES),$(notdir $(wildcard $(dir)/*.c)))
OFILES := $(CFILES:.c=.o)
export APP_ICON := $(CURDIR)/$(ICON)
export _3DSXFLAGS := --smdh=$(CURDIR)/$(TARGET).smdh
export OUTPUT := $(CURDIR)/$(TARGET)

.PHONY: all clean cia

all: $(TARGET).3dsx $(TARGET).cia

$(BUILD):
	@mkdir -p $@

$(TARGET).smdh: $(APP_ICON)

$(TARGET).3dsx: $(TARGET).elf $(TARGET).smdh

$(TARGET).elf: $(BUILD) $(foreach obj,$(OFILES),$(BUILD)/$(obj))
	$(CC) $(LDFLAGS) $(foreach obj,$(OFILES),$(BUILD)/$(obj)) $(LIBPATHS) $(LIBS) -o $@

$(BUILD)/%.o: source/%.c | $(BUILD)
	$(CC) $(CFLAGS) -c $< -o $@

cia: $(TARGET).cia

$(TARGET).cia: $(TARGET).elf $(TARGET).smdh assets/banner.png assets/banner.wav pokebank.rsf | $(BUILD)
	bannertool makebanner -i assets/banner.png -a assets/banner.wav -o $(BUILD)/banner.bnr
	makerom -f cia -o $@ -elf $(TARGET).elf -rsf pokebank.rsf -icon $(TARGET).smdh \
		-banner $(BUILD)/banner.bnr -exefslogo -target t

clean:
	@rm -rf $(BUILD) $(TARGET).3dsx $(TARGET).smdh $(TARGET).elf $(TARGET).cia $(TARGET).map

-include $(wildcard $(BUILD)/*.d)
