function onHomepage(e) {
  var section = CardService.newCardSection()
    .addWidget(
      CardService.newTextParagraph().setText(
        'Track numbered list headings and update section references across the document.'
      )
    )
    .addWidget(
      CardService.newTextButton()
        .setText('Open Cross-Section')
        .setTextButtonStyle(CardService.TextButtonStyle.FILLED)
        .setOnClickAction(
          CardService.newAction().setFunctionName('handleOpenSidebar')
        )
    );

  return CardService.newCardBuilder()
    .setHeader(
      CardService.newCardHeader()
        .setTitle('Cross-Section')
        .setSubtitle('Section reference manager')
    )
    .addSection(section)
    .build();
}

function handleOpenSidebar(e) {
  showSidebar();
}

function showSidebar() {
  var html = HtmlService.createHtmlOutputFromFile('Sidebar')
    .setTitle('Cross-Section');
  DocumentApp.getUi().showSidebar(html);
}

function getSectionData() {
  var doc = DocumentApp.getActiveDocument();
  var body = doc.getBody();
  var numChildren = body.getNumChildren();

  var sections = [];
  var listCounters = {};

  for (var i = 0; i < numChildren; i++) {
    var child = body.getChild(i);
    if (child.getType() !== DocumentApp.ElementType.LIST_ITEM) continue;

    var listItem = child.asListItem();
    if (!isNumberedGlyph(listItem.getGlyphType())) continue;

    var text = listItem.getText();
    if (!text || !text.trim()) continue;

    var listId = listItem.getListId();
    var nestingLevel = listItem.getNestingLevel();

    if (!listCounters[listId]) {
      listCounters[listId] = [];
    }
    var counters = listCounters[listId];

    while (counters.length <= nestingLevel) {
      counters.push(0);
    }
    counters[nestingLevel]++;
    for (var j = nestingLevel + 1; j < counters.length; j++) {
      counters[j] = 0;
    }

    sections.push({
      number: counters.slice(0, nestingLevel + 1).join('.'),
      text: text,
      level: nestingLevel + 1
    });
  }

  var references = findSectionMarkers(body);

  var validNumbers = {};
  for (var i = 0; i < sections.length; i++) {
    validNumbers[sections[i].number] = true;
  }
  for (var i = 0; i < references.length; i++) {
    references[i].valid = validNumbers.hasOwnProperty(references[i].number);
  }

  return { sections: sections, references: references };
}

function isNumberedGlyph(glyphType) {
  var gt = DocumentApp.GlyphType;
  return glyphType === gt.NUMBER ||
         glyphType === gt.LATIN_UPPER ||
         glyphType === gt.LATIN_LOWER ||
         glyphType === gt.ROMAN_UPPER ||
         glyphType === gt.ROMAN_LOWER;
}

function findSectionMarkers(body) {
  var markers = [];
  var pattern = '§\\s*\\d+(\\.\\d+)*';
  var searchResult = null;

  while (searchResult = body.findText(pattern, searchResult)) {
    var el = searchResult.getElement();
    var start = searchResult.getStartOffset();
    var end = searchResult.getEndOffsetInclusive();
    var fullText = el.asText().getText();
    var match = fullText.substring(start, end + 1);

    var ctxStart = Math.max(0, start - 40);
    var ctxEnd = Math.min(fullText.length, end + 41);
    var context = (ctxStart > 0 ? '…' : '') +
                  fullText.substring(ctxStart, ctxEnd) +
                  (ctxEnd < fullText.length ? '…' : '');

    markers.push({
      element: el,
      start: start,
      end: end,
      text: match,
      number: match.replace(/§\s*/, ''),
      context: context,
      index: markers.length
    });
  }

  return markers;
}

function updateReferences(updates) {
  if (!updates || updates.length === 0) return 0;

  var doc = DocumentApp.getActiveDocument();
  var body = doc.getBody();
  var markers = findSectionMarkers(body);

  var updateMap = {};
  for (var i = 0; i < updates.length; i++) {
    updateMap[updates[i].refIndex] = updates[i].newNumber;
  }

  var count = 0;
  for (var i = markers.length - 1; i >= 0; i--) {
    if (updateMap.hasOwnProperty(i)) {
      var m = markers[i];
      var text = m.element.editAsText();
      text.deleteText(m.start, m.end);
      text.insertText(m.start, '§' + updateMap[i]);
      count++;
    }
  }

  return count;
}
