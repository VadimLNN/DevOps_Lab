PORT ?= 8090
HOST ?= 127.0.0.1
PYTHON ?= python3
FILE ?=

.PHONY: help serve validate test check stats publish backup clean site
help:
	@echo 'serve [PORT=8090] — HTTP на 127.0.0.1; validate — контент и ссылки'
	@echo 'test — Node.js и Python tests; check — полная проверка + site/'
	@echo 'stats — банк заданий; publish FILE=imports/public.json — публичный снимок'
	@echo 'backup FILE=imports/devops-lab-backup.json — архив приватного экспорта'
	@echo 'clean — удалить только созданный скриптом site/; site — Pages artifact'
serve:
	$(PYTHON) -m http.server $(PORT) --bind $(HOST)
validate:
	$(PYTHON) scripts/validate.py
test:
	node --test tests/*.test.js
	$(PYTHON) -m unittest discover -s tests -p 'test_*.py' -v
check: validate test site
	git diff --check
stats:
	$(PYTHON) scripts/stats.py
publish:
	$(PYTHON) scripts/publish.py $(if $(FILE),"$(FILE)",)
backup:
	$(PYTHON) scripts/backup.py $(if $(FILE),"$(FILE)",)
site:
	$(PYTHON) scripts/site.py
clean:
	$(PYTHON) scripts/site.py --clean
