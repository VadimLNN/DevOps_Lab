PORT ?= 8090
HOST ?= 127.0.0.1

.PHONY: serve

serve:
	python -m http.server $(PORT) --bind $(HOST)