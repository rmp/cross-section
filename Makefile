all:
	clasp push

init:
	clasp create --type docs --title "Cross-Section"

deps:
	npm install -g @google/clasp
	clasp login
