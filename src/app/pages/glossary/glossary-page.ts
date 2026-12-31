import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Explains the terms, for everybody who uses the simulator or reads the insights. */
@Component({
  selector: 'app-glossary-page',
  imports: [RouterLink],
  templateUrl: './glossary-page.html',
  styleUrl: './glossary-page.scss',
})
export class GlossaryPage {}
