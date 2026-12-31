import { NgModule } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { ConfirmationService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DropdownModule } from 'primeng/dropdown';
import { BrowserModule } from '@angular/platform-browser';
import { JsonMapModule } from '@robequiron/json-map';
import { JsonViewerModule } from '@robequiron/json-viewer';
import { AppComponent } from './app.component';
import { HelpComponent } from './help/help.component';
import { IconPickerComponent } from './icon-picker/icon-picker.component';

@NgModule({
  declarations: [AppComponent, HelpComponent, IconPickerComponent],
  imports: [BrowserModule, BrowserAnimationsModule, FormsModule, ConfirmDialogModule, DropdownModule, JsonMapModule, JsonViewerModule],
  providers: [ConfirmationService],
  bootstrap: [AppComponent],
})
export class AppModule {}
