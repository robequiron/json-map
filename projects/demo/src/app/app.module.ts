import { NgModule } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { DropdownModule } from 'primeng/dropdown';
import { BrowserModule } from '@angular/platform-browser';
import { JsonMapModule } from '@robequiron/json-map';
import { JsonViewerModule } from '@robequiron/json-viewer';
import { AppComponent } from './app.component';

@NgModule({
  declarations: [AppComponent],
  imports: [BrowserModule, BrowserAnimationsModule, FormsModule, DropdownModule, JsonMapModule, JsonViewerModule],
  bootstrap: [AppComponent],
})
export class AppModule {}
